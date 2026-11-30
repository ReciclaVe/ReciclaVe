"use strict";

const crypto = require("node:crypto");

module.exports = function createAuthHandlers(context) {
  const { database, SYSTEM_PHASE, JWT_SECRET, sendJson, readJson } = context;

  function encodeBase64Url(value) {
    return Buffer.from(value)
      .toString("base64")
      .replace(/=/g, "")
      .replace(/\+/g, "-")
      .replace(/\//g, "_");
  }

  function signJwt(payload) {
    const header = encodeBase64Url(JSON.stringify({ alg: "HS256", typ: "JWT" }));
    const body = encodeBase64Url(JSON.stringify(payload));
    const signature = crypto
      .createHmac("sha256", JWT_SECRET)
      .update(`${header}.${body}`)
      .digest("base64")
      .replace(/=/g, "")
      .replace(/\+/g, "-")
      .replace(/\//g, "_");

    return `${header}.${body}.${signature}`;
  }

  function verifyPassword(password, encodedPassword) {
    const [, salt, expectedHash] = encodedPassword.split("$");

    if (!salt || !expectedHash) {
      return false;
    }

    const actualHash = crypto
      .scryptSync(password, salt, 64)
      .toString("hex");

    return crypto.timingSafeEqual(
      Buffer.from(actualHash, "hex"),
      Buffer.from(expectedHash, "hex"),
    );
  }

  function verifyJwt(token) {
    try {
      const [header, body, signature] = token.split(".");
      const expectedSignature = crypto
        .createHmac("sha256", JWT_SECRET)
        .update(`${header}.${body}`)
        .digest("base64")
        .replace(/=/g, "")
        .replace(/\+/g, "-")
        .replace(/\//g, "_");

      if (signature !== expectedSignature) {
        return null;
      }

      const payload = JSON.parse(
        Buffer.from(body, "base64").toString(),
      );
      const expired = payload.exp &&
        payload.exp < Math.floor(Date.now() / 1000);

      return expired ? null : payload;
    } catch {
      return null;
    }
  }

  function hashDeviceToken(token) {
    return crypto.createHash("sha256").update(token).digest("hex");
  }

  function extractDeviceToken(request) {
    const headerToken = request.headers["x-device-token"];
    if (typeof headerToken === "string" && headerToken.trim()) {
      return headerToken.trim();
    }

    const authorization = request.headers.authorization || "";
    if (authorization.startsWith("Bearer rcv_dev_")) {
      return authorization.slice(7).trim();
    }

    return null;
  }

  async function authenticateDeviceToken(token) {
    const tokenHash = hashDeviceToken(token);
    const device = await database.get(`
      SELECT id, nodo_id, punto_id, token_hash, estado
      FROM dispositivos_iot
      WHERE token_hash = ?
    `, [tokenHash]);

    if (!device || device.estado !== "activo") {
      return null;
    }

    const matches = crypto.timingSafeEqual(
      Buffer.from(tokenHash, "hex"),
      Buffer.from(device.token_hash, "hex"),
    );

    if (!matches) {
      return null;
    }

    return {
      sub: device.id,
      rol: "dispositivo_iot",
      nodo_id: device.nodo_id,
      punto_id: device.punto_id,
      entidad_id: null,
      is_device: true,
    };
  }

  async function authenticateRequest(request) {
    const deviceToken = extractDeviceToken(request);
    if (deviceToken) {
      return authenticateDeviceToken(deviceToken);
    }

    const authorization = request.headers.authorization || "";

    if (!authorization.startsWith("Bearer ")) {
      return null;
    }

    return verifyJwt(authorization.slice(7));
  }

  function mayAccessEntity(user, entityId) {
    if (!user || user.is_device) {
      return false;
    }

    if (user.rol === "administrador" ||
        user.rol === "chofer_operador" ||
        user.rol === "planta") {
      return true;
    }

    return Boolean(user.entidad_id && user.entidad_id === entityId);
  }

  function buildUserProfile(user, entity) {
    return {
      id: user.id,
      username: user.username,
      nombre_visible: user.nombre_visible,
      rol: user.rol,
      entidad_id: user.entidad_id || null,
      entidad_nombre: entity?.nombre || null,
      entidad_tipo: entity?.tipo || null,
      entidad_sector: entity?.sector_ubicacion || null,
      fase_sistema: SYSTEM_PHASE,
    };
  }

  async function getCurrentSession(request, response, user) {
    if (user.is_device) {
      sendJson(response, 403, {
        error: "Dispositivo IoT no tiene sesion de usuario",
      });
      return;
    }

    const record = await database.get(`
      SELECT id, username, nombre_visible, rol, entidad_id, estado
      FROM usuarios
      WHERE id = ?
    `, [user.sub]);

    if (!record || record.estado !== "activo") {
      sendJson(response, 401, { error: "Sesion invalida o usuario suspendido" });
      return;
    }

    const entity = await findUserEntity(record);
    sendJson(response, 200, {
      usuario: buildUserProfile(record, entity),
      exp: user.exp || null,
    });
  }

  async function login(request, response) {
    const body = await readJson(request);

    if (!body || !body.username || !body.password) {
      sendJson(response, 400, {
        error: "Campos username y password requeridos",
      });
      return;
    }

    const user = await database.get(`
      SELECT *
      FROM usuarios
      WHERE username = ?
    `, [body.username]);

    if (!user || !verifyPassword(body.password, user.password_hash)) {
      sendJson(response, 401, { error: "Credenciales invalidas" });
      return;
    }

    if (user.estado !== "activo") {
      sendJson(response, 403, { error: "Usuario suspendido" });
      return;
    }

    if (user.rol === "ciudadano" && SYSTEM_PHASE === "piloto") {
      sendJson(response, 403, {
        error: "Rol ciudadano bloqueado en fase piloto",
      });
      return;
    }

    if (user.rol === "planta" && SYSTEM_PHASE === "piloto") {
      sendJson(response, 403, {
        error: "Rol planta no habilitado en fase piloto",
      });
      return;
    }

    const entity = await findUserEntity(user);
    const payload = createUserJwtPayload(user);

    sendJson(response, 200, {
      access_token: signJwt(payload),
      token_type: "Bearer",
      expires_in: 28800,
      usuario: buildUserProfile(user, entity),
    });
  }

  async function findUserEntity(user) {
    if (!user.entidad_id) {
      return null;
    }

    return database.get(`
      SELECT nombre, tipo, sector_ubicacion
      FROM entidades
      WHERE id = ?
    `, [user.entidad_id]);
  }

  function createUserJwtPayload(user) {
    return {
      sub: user.id,
      rol: user.rol,
      entidad_id: user.entidad_id || null,
      exp: Math.floor(Date.now() / 1000) + 28800,
    };
  }

  return {
    authenticateRequest,
    getCurrentSession,
    hashDeviceToken,
    login,
    mayAccessEntity,
  };
};
