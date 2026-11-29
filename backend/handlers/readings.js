"use strict";

module.exports = function createReadingHandlers(context) {
  const { database, sendJson, readJson, timestampNow, auditAction, SQL_ENTITY_BY_ID, IOT_RANGE_ERROR } = context;

  async function ingestReading(request, response, user) {
    if (user.rol !== "administrador" &&
        user.rol !== "chofer_operador") {
      sendJson(response, 403, {
        error: "Solo administrador o chofer puede ingresar lecturas",
      });
      return;
    }

    const body = await readJson(request);
    if (!body?.punto_id) {
      sendJson(response, 400, { error: "Falta punto_id" });
      return;
    }

    const point = database.prepare(
      "SELECT * FROM puntos WHERE id = ?",
    ).get(body.punto_id);

    if (!point) {
      sendJson(response, 404, { error: "Punto no encontrado" });
      return;
    }

    const validation = validateReading(body, point);
    if (validation) {
      sendJson(response, 422, { error: validation });
      return;
    }

    const entity = database.prepare(SQL_ENTITY_BY_ID).get(point.entidad_id);
    const reading = calculateReading(body, point);

    try {
      insertReading({
        body,
        point,
        entity,
        reading,
        user,
      });
    } catch (error) {
      if (String(error).includes("UNIQUE")) {
        sendJson(response, 200, {
          punto_id: point.id,
          idempotente_repetido: true,
        });
        return;
      }

      throw error;
    }

    sendJson(response, 201, {
      punto_id: point.id,
      entidad_id: entity.id,
      ocupacion_pct: reading.occupancy,
      alerta_80_activa: reading.alert,
      tapa_abierta: reading.lidOpen,
    });
  }

  function validateReading(body, point) {
    const distance = Number(body.distancia_cm);
    const height = Number(body.altura_util_cm || point.altura_util_cm || 100);
    const weight = Number(body.peso_acumulado_kg || 0);
    const battery = Number(body.voltaje_bateria_v ?? body.bateria_v);

    if (!Number.isFinite(distance) || distance < 0) {
      return IOT_RANGE_ERROR;
    }

    if (!Number.isFinite(height) || height <= 0 ||
        distance > height) {
      return IOT_RANGE_ERROR;
    }

    if (!Number.isFinite(weight) || !Number.isFinite(battery)) {
      return IOT_RANGE_ERROR;
    }

    return null;
  }

  function calculateReading(body, point) {
    const distance = Number(body.distancia_cm);
    const height = Number(body.altura_util_cm || point.altura_util_cm || 100);
    const lidOpen = parseLidState(body.estado_tapa ?? body.tapa_abierta);
    const occupancy = Number(
      (((height - distance) / height) * 100).toFixed(2),
    );
    const boundedOccupancy = Math.max(0, Math.min(100, occupancy));

    return {
      occupancy: boundedOccupancy,
      lidOpen,
      alert: boundedOccupancy >= 80 && !lidOpen,
    };
  }

  function parseLidState(state) {
    if (typeof state === "string") {
      return state.toLowerCase() === "abierta";
    }

    return Boolean(state);
  }

  function insertReading({ body, point, entity, reading, user }) {
    database.prepare(`
      INSERT INTO lecturas(
        nodo_id,
        punto_id,
        entidad_id,
        timestamp,
        distancia_cm,
        ocupacion_pct,
        peso_acumulado_kg,
        bateria_v,
        temperatura_c,
        tapa_abierta,
        alerta_80_activa
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      body.nodo_id || "nodo-sin-id",
      point.id,
      entity.id,
      body.timestamp || timestampNow(),
      Number(body.distancia_cm),
      reading.occupancy,
      Number(body.peso_acumulado_kg || 0),
      Number(body.voltaje_bateria_v ?? body.bateria_v),
      body.temperatura_c == null ? null : Number(body.temperatura_c),
      reading.lidOpen ? 1 : 0,
      reading.alert ? 1 : 0,
    );

    database.prepare(`
      UPDATE puntos
      SET ocupacion_pct = ?
      WHERE id = ?
    `).run(reading.occupancy, point.id);

    auditAction({
      actorId: user.sub,
      role: user.rol,
      action: "lectura_contenedor",
      target: point.id,
      payload: {
        ocupacion_pct: reading.occupancy,
        alerta_80_activa: reading.alert,
        tapa_abierta: reading.lidOpen,
      },
    });
  }

  return {
    ingestReading,
  };
};
