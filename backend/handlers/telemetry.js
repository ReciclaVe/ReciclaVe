"use strict";

const crypto = require("node:crypto");

const TELEMETRY_UNAUTH = "API Key invalida o ausente";
const TELEMETRY_READ_DENIED = "Solo administrador o chofer puede consultar telemetria";

function safeCompareStrings(actual, expected) {
  if (typeof actual !== "string" || typeof expected !== "string") {
    return false;
  }

  const a = Buffer.from(actual);
  const b = Buffer.from(expected);
  if (a.length !== b.length || a.length === 0) {
    return false;
  }

  return crypto.timingSafeEqual(a, b);
}

function isOptionalNumberInRange(value, min, max) {
  if (value === undefined || value === null) {
    return true;
  }

  return typeof value === "number" &&
    Number.isFinite(value) &&
    value >= min &&
    value <= max;
}

function validateTelemetryPayload(body) {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return "JSON mal formado";
  }

  if (typeof body.contenedor_id !== "string" ||
      body.contenedor_id.trim().length === 0 ||
      body.contenedor_id.length > 64) {
    return "Campo contenedor_id requerido";
  }

  if (typeof body.distancia_cm !== "number" ||
      !Number.isFinite(body.distancia_cm) ||
      body.distancia_cm < 0 ||
      body.distancia_cm > 400) {
    return "Campo distancia_cm fuera de rango (0-400)";
  }

  if (!Number.isInteger(body.porcentaje_llenado) ||
      body.porcentaje_llenado < 0 ||
      body.porcentaje_llenado > 100) {
    return "Campo porcentaje_llenado debe ser entero entre 0 y 100";
  }

  if (typeof body.alerta_80 !== "boolean") {
    return "Campo alerta_80 debe ser booleano";
  }

  if (!isOptionalNumberInRange(body.peso_kg, 0, 200)) {
    return "Campo peso_kg fuera de rango (0-200)";
  }

  if (!isOptionalNumberInRange(body.bateria_v, 0, 10)) {
    return "Campo bateria_v fuera de rango (0-10)";
  }

  return null;
}

function toCsvCell(value) {
  const raw = value === null || value === undefined ? "" : String(value);
  return /[",\n]/.test(raw) ? `"${raw.replace(/"/g, "\"\"")}"` : raw;
}

module.exports = function createTelemetryHandlers(context) {
  const {
    database,
    sendJson,
    readJson,
    timestampNow,
    auditAction,
    hashDeviceToken,
  } = context;

  async function authenticateTelemetryApiKey(request) {
    const rawKey = request.headers["x-api-key"] || request.headers["x-device-token"];
    if (typeof rawKey !== "string" || !rawKey.trim()) {
      return null;
    }

    const key = rawKey.trim();
    const envKey = process.env.DEVICE_API_KEY;
    if (envKey && safeCompareStrings(key, envKey)) {
      return { actorId: "device-api-key", role: "dispositivo_iot", device: null };
    }

    const tokenHash = hashDeviceToken(key);
    const device = await database.get(
      "SELECT id, nodo_id, punto_id, token_hash, estado FROM dispositivos_iot WHERE token_hash = ?",
      [tokenHash],
    );

    if (device && device.estado === "activo" &&
        safeCompareStrings(tokenHash, device.token_hash)) {
      return { actorId: device.id, role: "dispositivo_iot", device };
    }

    return null;
  }

  async function resolveLinkedPoint(contenedorId, device) {
    if (device?.punto_id) {
      return database.get("SELECT id, codigo_externo FROM puntos WHERE id = ?", [device.punto_id]);
    }

    const byNode = await database.get(
      "SELECT p.id, p.codigo_externo FROM dispositivos_iot d JOIN puntos p ON p.id = d.punto_id WHERE d.nodo_id = ?",
      [contenedorId],
    );
    if (byNode) {
      return byNode;
    }

    const normalizedCode = contenedorId.toUpperCase().replace(/^CONT-/, "P-");
    return database.get(
      "SELECT id, codigo_externo FROM puntos WHERE codigo_externo = ? OR codigo_externo = ?",
      [contenedorId, normalizedCode],
    );
  }

  async function receiveTelemetry(request, response) {
    const auth = await authenticateTelemetryApiKey(request);
    if (!auth) {
      sendJson(response, 401, { error: TELEMETRY_UNAUTH });
      return;
    }

    const body = await readJson(request);
    const validationError = validateTelemetryPayload(body);
    if (validationError) {
      sendJson(response, 422, { error: validationError });
      return;
    }

    const containerId = body.contenedor_id.trim();
    const sqliteAlert = body.alerta_80 ? 1 : 0;
    const alertDbValue = database.driver === "postgres" ? body.alerta_80 : sqliteAlert;

    await database.run(`
      INSERT INTO lecturas_contenedores(
        contenedor_id,
        distancia_cm,
        porcentaje_llenado,
        peso_kg,
        bateria_v,
        alerta_80
      )
      VALUES (?, ?, ?, ?, ?, ?)
    `, [
      containerId,
      body.distancia_cm,
      body.porcentaje_llenado,
      body.peso_kg ?? null,
      body.bateria_v ?? null,
      alertDbValue,
    ]);

    const linkedPoint = await resolveLinkedPoint(containerId, auth.device);
    if (linkedPoint) {
      await database.run(
        "UPDATE puntos SET ocupacion_pct = ? WHERE id = ?",
        [body.porcentaje_llenado, linkedPoint.id],
      );
    }

    if (auth.device?.id) {
      await database.run(
        "UPDATE dispositivos_iot SET ultimo_contacto = ? WHERE id = ?",
        [timestampNow(), auth.device.id],
      );
    }

    await auditAction({
      actorId: auth.actorId,
      role: auth.role,
      action: "telemetria_v1",
      target: linkedPoint?.id || containerId,
      payload: {
        contenedor_id: containerId,
        distancia_cm: body.distancia_cm,
        porcentaje_llenado: body.porcentaje_llenado,
        peso_kg: body.peso_kg ?? null,
        bateria_v: body.bateria_v ?? null,
        alerta_80: body.alerta_80,
      },
    });

    sendJson(response, 201, {
      status: "ok",
      mensaje: "Lectura almacenada",
      contenedor_id: containerId,
      porcentaje_llenado: body.porcentaje_llenado,
      alerta_activada: body.alerta_80,
      punto_vinculado: linkedPoint?.codigo_externo || null,
    });
  }

  async function listTelemetry(request, response, user, url) {
    if (user.rol !== "administrador" && user.rol !== "chofer_operador") {
      sendJson(response, 403, { error: TELEMETRY_READ_DENIED });
      return;
    }

    const containerId = url.searchParams.get("contenedor_id");
    const limit = Math.min(Math.max(Number(url.searchParams.get("limit") || 50), 1), 1000);
    const format = url.searchParams.get("formato") || "json";

    const rows = containerId
      ? await database.all(`
          SELECT id, created_at, contenedor_id, distancia_cm, porcentaje_llenado, peso_kg, bateria_v, alerta_80
          FROM lecturas_contenedores
          WHERE contenedor_id = ?
          ORDER BY created_at DESC, id DESC
          LIMIT ?
        `, [containerId, limit])
      : await database.all(`
          SELECT id, created_at, contenedor_id, distancia_cm, porcentaje_llenado, peso_kg, bateria_v, alerta_80
          FROM lecturas_contenedores
          ORDER BY created_at DESC, id DESC
          LIMIT ?
        `, [limit]);

    const normalized = rows.map((row) => ({
      id: Number(row.id),
      created_at: row.created_at,
      contenedor_id: row.contenedor_id,
      distancia_cm: Number(row.distancia_cm),
      porcentaje_llenado: Number(row.porcentaje_llenado),
      peso_kg: row.peso_kg === null ? null : Number(row.peso_kg),
      bateria_v: row.bateria_v === null ? null : Number(row.bateria_v),
      alerta_80: Boolean(row.alerta_80),
    }));

    if (format === "csv") {
      const header = "id,created_at,contenedor_id,distancia_cm,porcentaje_llenado,peso_kg,bateria_v,alerta_80";
      const lines = normalized.map((r) => [
        r.id,
        r.created_at,
        r.contenedor_id,
        r.distancia_cm,
        r.porcentaje_llenado,
        r.peso_kg ?? "",
        r.bateria_v ?? "",
        r.alerta_80,
      ].map(toCsvCell).join(","));
      const csv = `${header}\n${lines.join("\n")}\n`;
      response.writeHead(200, {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": "attachment; filename=\"telemetria-esp32.csv\"",
        "Content-Length": Buffer.byteLength(csv),
        "Cache-Control": "no-store",
        "Access-Control-Allow-Origin": "*",
      });
      response.end(csv);
      return;
    }

    sendJson(response, 200, {
      total: normalized.length,
      lecturas: normalized,
    });
  }

  return {
    receiveTelemetry,
    listTelemetry,
  };
};
