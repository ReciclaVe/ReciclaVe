"use strict";

module.exports = function createPointHandlers(context) {
  const { database, sendJson, timestampNow, mayAccessEntity, monthUsage, balance, ACCESS_DENIED_ENTITY, ENTITY_NOT_FOUND, SQL_ENTITY_BY_ID } = context;

  async function listPoints(request, response, user, url) {
    if (user.is_device) {
      sendJson(response, 403, { error: ACCESS_DENIED_ENTITY });
      return;
    }

    const requestedEntityId = url.searchParams.get("entidad");

    if (requestedEntityId && !mayAccessEntity(user, requestedEntityId)) {
      sendJson(response, 403, {
        error: ACCESS_DENIED_ENTITY,
      });
      return;
    }

    const scopedEntityId = resolveEntityScope(user, requestedEntityId);
    const points = scopedEntityId
      ? await database.all(`
          SELECT p.*, e.nombre AS entidad_nombre
          FROM puntos p
          LEFT JOIN entidades e ON e.id = p.entidad_id
          WHERE p.entidad_id = ?
        `, [scopedEntityId])
      : await database.all(`
          SELECT p.*, e.nombre AS entidad_nombre
          FROM puntos p
          LEFT JOIN entidades e ON e.id = p.entidad_id
        `);

    const formatted = await Promise.all(points.map(pointToResponse));
    sendJson(response, 200, {
      total: formatted.length,
      puntos: formatted,
    });
  }

  function resolveEntityScope(user, requestedEntityId) {
    if (requestedEntityId) {
      return requestedEntityId;
    }

    const globalRoles = ["administrador", "chofer_operador", "planta"];
    if (globalRoles.includes(user.rol)) {
      return null;
    }

    return user.entidad_id || null;
  }

  async function findLatestEsp32Reading(point) {
    const contCode = point.codigo_externo.toUpperCase().replace(/^P-/, "CONT-");
    const node = await database.get(
      "SELECT nodo_id FROM dispositivos_iot WHERE punto_id = ? LIMIT 1",
      [point.id],
    );
    const nodeId = node?.nodo_id || point.codigo_externo;

    const row = await database.get(`
      SELECT created_at, contenedor_id, distancia_cm, porcentaje_llenado, peso_kg, bateria_v, alerta_80
      FROM lecturas_contenedores
      WHERE contenedor_id IN (?, ?, ?)
      ORDER BY created_at DESC, id DESC
      LIMIT 1
    `, [point.codigo_externo, contCode, nodeId]);

    if (!row) {
      return null;
    }

    return {
      nodo_id: row.contenedor_id,
      timestamp: row.created_at instanceof Date ? row.created_at.toISOString() : String(row.created_at),
      distancia_cm: Number(row.distancia_cm),
      ocupacion_pct: Number(row.porcentaje_llenado),
      peso_acumulado_kg: row.peso_kg === null ? 0 : Number(row.peso_kg),
      bateria_v: row.bateria_v === null ? null : Number(row.bateria_v),
      temperatura_c: null,
      tapa_abierta: false,
      alerta_80_activa: Boolean(row.alerta_80),
    };
  }

  function pickNewestReading(classicReading, esp32Reading) {
    if (!classicReading) return esp32Reading;
    if (!esp32Reading) return classicReading;
    const t1 = Date.parse(classicReading.timestamp) || 0;
    const t2 = Date.parse(esp32Reading.timestamp) || 0;
    return t2 >= t1 ? esp32Reading : classicReading;
  }

  async function pointToResponse(point) {
    const [lastClassic, lastEsp32] = await Promise.all([
      database.get(`
        SELECT *
        FROM lecturas
        WHERE punto_id = ?
        ORDER BY timestamp DESC
        LIMIT 1
      `, [point.id]),
      findLatestEsp32Reading(point),
    ]);
    const latest = pickNewestReading(lastClassic, lastEsp32);

    return {
      id: point.id,
      codigo_externo: point.codigo_externo,
      nombre: point.nombre,
      entidad_id: point.entidad_id,
      entidad_nombre: point.entidad_nombre || null,
      sector: point.sector,
      tipo: point.tipo,
      latitud: point.latitud,
      longitud: point.longitud,
      fuente_coordenada: point.fuente_coordenada,
      estado: point.estado,
      ultima_lectura: readingToResponse(latest, point),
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
      nodo_id: reading.nodo_id,
      timestamp: reading.timestamp,
      distancia_cm: reading.distancia_cm,
      ocupacion_pct: reading.ocupacion_pct,
      peso_acumulado_kg: reading.peso_acumulado_kg,
      bateria_v: reading.bateria_v,
      temperatura_c: reading.temperatura_c,
      tapa_abierta: Boolean(reading.tapa_abierta),
      alerta_80_activa: Boolean(reading.alerta_80_activa),
    };
  }

  async function getEntityState(request, response, user, url, entityId) {
    if (!mayAccessEntity(user, entityId)) {
      sendJson(response, 403, {
        error: ACCESS_DENIED_ENTITY,
      });
      return;
    }

    const entity = await database.get(SQL_ENTITY_BY_ID, [entityId]);

    if (!entity) {
      sendJson(response, 404, { error: ENTITY_NOT_FOUND });
      return;
    }

    const [usage, points, currentBalance] = await Promise.all([
      monthUsage(entityId),
      database.all("SELECT * FROM puntos WHERE entidad_id = ?", [entityId]),
      balance(entityId),
    ]);
    const safeBalance = currentBalance || 0;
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
      saldo_tokens: safeBalance,
      equivalente_usd: safeBalance / 100,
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

  async function listEntityMovements(request, response, user, url, entityId) {
    if (!mayAccessEntity(user, entityId)) {
      sendJson(response, 403, {
        error: ACCESS_DENIED_ENTITY,
      });
      return;
    }

    const entity = await database.get(
      "SELECT id FROM entidades WHERE id = ?",
      [entityId],
    );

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
    const movements = await database.all(query, parameters);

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
