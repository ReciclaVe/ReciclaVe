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

  function authenticateRequest(request) {
    const authorization = request.headers.authorization || "";

    if (!authorization.startsWith("Bearer ")) {
      return null;
    }

    return verifyJwt(authorization.slice(7));
  }

  function mayAccessEntity(user, entityId) {
    if (!user) {
      return false;
    }

    if (user.rol === "administrador" || user.rol === "chofer_operador") {
      return true;
    }

    return Boolean(user.entidad_id && user.entidad_id === entityId);
  }

  async function login(request, response) {
    const body = await readJson(request);

    if (!body || !body.username || !body.password) {
      sendJson(response, 400, {
        error: "Campos username y password requeridos",
      });
      return;
    }

    const user = database.prepare(`
      SELECT *
      FROM usuarios
      WHERE username = ?
    `).get(body.username);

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

    const entity = findUserEntity(user);
    const payload = createUserJwtPayload(user);

    sendJson(response, 200, {
      access_token: signJwt(payload),
      token_type: "Bearer",
      expires_in: 28800,
      usuario: {
        id: user.id,
        nombre_visible: user.nombre_visible,
        rol: user.rol,
        entidad_id: user.entidad_id || null,
        entidad_tipo: entity?.tipo || null,
        fase_sistema: SYSTEM_PHASE,
      },
    });
  }

  function findUserEntity(user) {
    if (!user.entidad_id) {
      return null;
    }

    return database.prepare(`
      SELECT tipo
      FROM entidades
      WHERE id = ?
    `).get(user.entidad_id);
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
    login,
    mayAccessEntity,
  };
};
