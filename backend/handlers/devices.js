"use strict";

const crypto = require("node:crypto");

const DEVICE_ROLE_ERROR = "Solo administrador puede gestionar dispositivos IoT";

module.exports = function createDeviceHandlers(context) {
  const {
    database,
    sendJson,
    readJson,
    createUuid,
    timestampNow,
    auditAction,
    hashDeviceToken,
  } = context;

  async function listDevices(request, response, user) {
    if (user.rol !== "administrador") {
      sendJson(response, 403, { error: DEVICE_ROLE_ERROR });
      return;
    }

    const devices = await database.all(`
      SELECT
        d.id,
        d.nodo_id,
        d.punto_id,
        d.estado,
        d.conectividad,
        d.ultimo_contacto,
        d.creado_en,
        p.codigo_externo,
        p.nombre AS punto_nombre,
        p.sector
      FROM dispositivos_iot d
      JOIN puntos p ON p.id = d.punto_id
      ORDER BY d.creado_en DESC
    `);

    sendJson(response, 200, {
      total: devices.length,
      dispositivos: devices,
    });
  }

  async function registerDevice(request, response, user) {
    if (user.rol !== "administrador") {
      sendJson(response, 403, { error: DEVICE_ROLE_ERROR });
      return;
    }

    const body = await readJson(request);
    if (!body?.nodo_id || !body?.punto_id) {
      sendJson(response, 400, {
        error: "Campos nodo_id y punto_id requeridos",
      });
      return;
    }

    const point = await database.get(
      "SELECT id, nombre FROM puntos WHERE id = ?",
      [body.punto_id],
    );

    if (!point) {
      sendJson(response, 404, { error: "Punto no encontrado" });
      return;
    }

    const existing = await database.get(
      "SELECT id FROM dispositivos_iot WHERE nodo_id = ?",
      [body.nodo_id],
    );

    if (existing) {
      sendJson(response, 409, { error: "nodo_id ya registrado" });
      return;
    }

    const created = await createDeviceRecord(body, point, user);
    sendJson(response, 201, created);
  }

  async function createDeviceRecord(body, point, user) {
    const id = createUuid();
    const rawToken = `rcv_dev_${crypto.randomBytes(24).toString("hex")}`;
    const tokenHash = hashDeviceToken(rawToken);
    const createdAt = timestampNow();

    await database.run(`
      INSERT INTO dispositivos_iot(
        id,
        nodo_id,
        punto_id,
        token_hash,
        estado,
        conectividad,
        creado_en
      )
      VALUES (?, ?, ?, ?, 'activo', 'wifi_http', ?)
    `, [id, body.nodo_id, point.id, tokenHash, createdAt]);

    await auditAction({
      actorId: user.sub,
      role: user.rol,
      action: "dispositivo_iot_creado",
      target: point.id,
      payload: {
        id,
        nodo_id: body.nodo_id,
        conectividad: "wifi_http",
      },
    });

    return {
      id,
      nodo_id: body.nodo_id,
      punto_id: point.id,
      punto_nombre: point.nombre,
      estado: "activo",
      conectividad: "wifi_http",
      creado_en: createdAt,
      device_token: rawToken,
      aviso_seguridad:
        "Guarda este token fuera del codigo y del repositorio (por ejemplo en NVS/Preferences del ESP32-S3). No volvera a mostrarse.",
    };
  }

  async function updateDeviceStatus(request, response, user, deviceId) {
    if (user.rol !== "administrador") {
      sendJson(response, 403, { error: DEVICE_ROLE_ERROR });
      return;
    }

    const device = await database.get(
      "SELECT id, nodo_id, punto_id, estado FROM dispositivos_iot WHERE id = ?",
      [deviceId],
    );

    if (!device) {
      sendJson(response, 404, { error: "Dispositivo IoT no encontrado" });
      return;
    }

    const body = await readJson(request);
    if (!body || !["activo", "revocado"].includes(body.estado)) {
      sendJson(response, 400, {
        error: "Estado invalido: usar 'activo' o 'revocado'",
      });
      return;
    }

    await database.run(
      "UPDATE dispositivos_iot SET estado = ? WHERE id = ?",
      [body.estado, deviceId],
    );

    await auditAction({
      actorId: user.sub,
      role: user.rol,
      action: "dispositivo_iot_estado",
      target: device.punto_id,
      payload: {
        id: deviceId,
        nodo_id: device.nodo_id,
        estado: body.estado,
      },
    });

    sendJson(response, 200, {
      id: deviceId,
      nodo_id: device.nodo_id,
      estado: body.estado,
    });
  }

  return {
    listDevices,
    registerDevice,
    updateDeviceStatus,
  };
};
