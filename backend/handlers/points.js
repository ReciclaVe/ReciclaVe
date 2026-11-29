"use strict";

module.exports = function createPointHandlers(context) {
  const { database, sendJson, timestampNow, mayAccessEntity, monthUsage, balance, ACCESS_DENIED_ENTITY, ENTITY_NOT_FOUND, SQL_ENTITY_BY_ID } = context;

  function listPoints(request, response, user, url) {
    const entityId = url.searchParams.get("entidad");

    if (entityId && !mayAccessEntity(user, entityId)) {
      sendJson(response, 403, {
        error: ACCESS_DENIED_ENTITY,
      });
      return;
    }

    const points = entityId
      ? database.prepare("SELECT * FROM puntos WHERE entidad_id = ?").all(entityId)
      : database.prepare("SELECT * FROM puntos").all();

    sendJson(response, 200, {
      total: points.length,
      puntos: points.map(pointToResponse),
    });
  }

  function pointToResponse(point) {
    const lastReading = database.prepare(`
      SELECT *
      FROM lecturas
      WHERE punto_id = ?
      ORDER BY timestamp DESC
      LIMIT 1
    `).get(point.id);

    return {
      id: point.id,
      codigo_externo: point.codigo_externo,
      nombre: point.nombre,
      entidad_id: point.entidad_id,
      sector: point.sector,
      tipo: point.tipo,
      latitud: point.latitud,
      longitud: point.longitud,
      fuente_coordenada: point.fuente_coordenada,
      ultima_lectura: readingToResponse(lastReading, point),
    };
  }

  function readingToResponse(reading, point) {
    if (!reading) {
      return {
        timestamp: null,
        ocupacion_pct: point.ocupacion_pct,
        peso_acumulado_kg: 0,
        bateria_v: null,
        tapa_abierta: false,
        alerta_80_activa: point.ocupacion_pct >= 80,
      };
    }

    return {
      timestamp: reading.timestamp,
      ocupacion_pct: reading.ocupacion_pct,
      peso_acumulado_kg: reading.peso_acumulado_kg,
      bateria_v: reading.bateria_v,
      tapa_abierta: Boolean(reading.tapa_abierta),
      alerta_80_activa: Boolean(reading.alerta_80_activa),
    };
  }

  function getEntityState(request, response, user, url, entityId) {
    if (!mayAccessEntity(user, entityId)) {
      sendJson(response, 403, {
        error: ACCESS_DENIED_ENTITY,
      });
      return;
    }

    const entity = database.prepare(SQL_ENTITY_BY_ID).get(entityId);

    if (!entity) {
      sendJson(response, 404, { error: ENTITY_NOT_FOUND });
      return;
    }

    const usage = monthUsage(entityId);
    const points = database.prepare(
      "SELECT * FROM puntos WHERE entidad_id = ?",
    ).all(entityId);
    const alerts = points
      .filter((point) => point.ocupacion_pct >= 80)
      .map(pointToAlert);
    const average = calculateAverageOccupation(points);

    sendJson(response, 200, {
      entidad: {
        id: entity.id,
        nombre: entity.nombre,
        tipo: entity.tipo,
        sector_ubicacion: entity.sector_ubicacion,
      },
      saldo_tokens: balance(entityId) || 0,
      equivalente_usd: (balance(entityId) || 0) / 100,
      saldo_fuente: "reconstruido_movimientos",
      emision_mes_actual: usage.emision,
      tope_emision_mensual: entity.tope_emision_mensual,
      canje_mes_actual: usage.canje,
      tope_canje_mensual: entity.tope_canje_mensual,
      resumen_puntos: {
        total_puntos: points.length,
        en_alerta_80: alerts.length,
        promedio_ocupacion_pct: average,
      },
      alertas_activas: alerts,
    });
  }

  function pointToAlert(point) {
    return {
      punto_id: point.id,
      nombre: point.nombre,
      ocupacion_pct: point.ocupacion_pct,
      timestamp: timestampNow(),
    };
  }

  function calculateAverageOccupation(points) {
    if (points.length === 0) {
      return 0;
    }

    const sum = points.reduce(
      (total, point) => total + point.ocupacion_pct,
      0,
    );
    return Number((sum / points.length).toFixed(2));
  }

  function listEntityMovements(request, response, user, url, entityId) {
    if (!mayAccessEntity(user, entityId)) {
      sendJson(response, 403, {
        error: ACCESS_DENIED_ENTITY,
      });
      return;
    }

    const entity = database.prepare(
      "SELECT id FROM entidades WHERE id = ?",
    ).get(entityId);

    if (!entity) {
      sendJson(response, 404, { error: ENTITY_NOT_FOUND });
      return;
    }

    const limit = Math.min(
      Number(url.searchParams.get("limit") || 30),
      100,
    );
    const offset = Math.max(
      Number(url.searchParams.get("offset") || 0),
      0,
    );
    const type = url.searchParams.get("tipo");
    const query = buildMovementQuery(type);
    const parameters = buildMovementParameters({
      entityId,
      type,
      limit,
      offset,
    });
    const movements = database.prepare(query).all(...parameters);

    sendJson(response, 200, {
      entidad_id: entityId,
      total: movements.length,
      movimientos: movements.map((movement) => ({
        id: movement.id,
        tipo: movement.tipo,
        cantidad_entera: movement.cantidad_entera,
        saldo_resultante: movement.saldo_resultante,
        referencia_tipo: movement.referencia_tipo,
        referencia_id: movement.referencia_id,
        timestamp: movement.timestamp,
      })),
    });
  }

  function buildMovementQuery(type) {
    const validTypes = ["emision", "canje"];
    const typeFilter = validTypes.includes(type)
      ? " AND tipo = ?"
      : "";

    return `
      SELECT *
      FROM movimientos
      WHERE titular_id = ?${typeFilter}
      ORDER BY timestamp DESC, id DESC
      LIMIT ? OFFSET ?
    `;
  }

  function buildMovementParameters({ entityId, type, limit, offset }) {
    if (["emision", "canje"].includes(type)) {
      return [entityId, type, limit, offset];
    }

    return [entityId, limit, offset];
  }

  return {
    listPoints,
    getEntityState,
    listEntityMovements,
  };
};
