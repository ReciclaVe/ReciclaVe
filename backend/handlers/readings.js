"use strict";

module.exports = function createReadingHandlers(context) {
  const { database, sendJson, readJson, timestampNow, auditAction, SQL_ENTITY_BY_ID, IOT_RANGE_ERROR } = context;

  const ALLOWED_INGEST_ROLES = [
    "administrador",
    "chofer_operador",
    "dispositivo_iot",
  ];

  function validateDeviceScope(user, body) {
    if (!user.is_device) {
      return null;
    }

    if (body.punto_id && body.punto_id !== user.punto_id) {
      return "Dispositivo IoT solo puede reportar su punto asignado";
    }

    if (body.nodo_id && body.nodo_id !== user.nodo_id) {
      return "nodo_id no coincide con el dispositivo autenticado";
    }

    return null;
  }

  async function ingestReading(request, response, user) {
    if (!ALLOWED_INGEST_ROLES.includes(user.rol)) {
      sendJson(response, 403, {
        error: "Solo administrador, chofer o dispositivo IoT puede ingresar lecturas",
      });
      return;
    }

    const body = await readJson(request);
    if (!body || typeof body !== "object") {
      sendJson(response, 400, { error: "JSON invalido" });
      return;
    }

    const scopeError = validateDeviceScope(user, body);
    if (scopeError) {
      sendJson(response, 403, { error: scopeError });
      return;
    }

    const targetPointId = body.punto_id || user.punto_id;
    if (!targetPointId) {
      sendJson(response, 400, { error: "Falta punto_id" });
      return;
    }

    const point = await database.get(
      "SELECT * FROM puntos WHERE id = ?",
      [targetPointId],
    );

    if (!point) {
      sendJson(response, 404, { error: "Punto no encontrado" });
      return;
    }

    const validation = validateReading(body, point);
    if (validation) {
      sendJson(response, 422, { error: validation });
      return;
    }

    const entity = await database.get(SQL_ENTITY_BY_ID, [point.entidad_id]);
    const reading = calculateReading(body, point);

    try {
      await insertReading({
        body,
        point,
        entity,
        reading,
        user,
      });
    } catch (error) {
      if (database.isUniqueError(error)) {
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
      nodo_id: user.is_device ? user.nodo_id : body.nodo_id || "nodo-sin-id",
      ocupacion_pct: reading.occupancy,
      alerta_80_activa: reading.alert,
      tapa_abierta: reading.lidOpen,
      descartada_tapa_abierta: reading.lidOpen,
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

  async function insertReading({ body, point, entity, reading, user }) {
    const nodeId = user.is_device ? user.nodo_id : body.nodo_id || "nodo-sin-id";
    const now = timestampNow();

    await database.run(`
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
    `, [
      nodeId,
      point.id,
      entity.id,
      body.timestamp || now,
      Number(body.distancia_cm),
      reading.occupancy,
      Number(body.peso_acumulado_kg || 0),
      Number(body.voltaje_bateria_v ?? body.bateria_v),
      body.temperatura_c == null ? null : Number(body.temperatura_c),
      reading.lidOpen ? 1 : 0,
      reading.alert ? 1 : 0,
    ]);

    if (!reading.lidOpen) {
      await database.run(`
        UPDATE puntos
        SET ocupacion_pct = ?
        WHERE id = ?
      `, [reading.occupancy, point.id]);
    }

    if (user.is_device) {
      await database.run(`
        UPDATE dispositivos_iot
        SET ultimo_contacto = ?
        WHERE id = ?
      `, [now, user.sub]);
    }

    await auditAction({
      actorId: user.sub,
      role: user.rol,
      action: "lectura_contenedor",
      target: point.id,
      payload: {
        nodo_id: nodeId,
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
