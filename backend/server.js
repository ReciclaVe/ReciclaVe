"use strict";

const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const { DatabaseSync } = require("node:sqlite");

const PORT = Number(process.env.PORT || 3001);
const JWT_SECRET =
  process.env.RECICLAVE_JWT_SECRET ||
  "reciclave-demo-change-in-production";
const SYSTEM_PHASE = process.env.RECICLAVE_PHASE || "piloto";
const ECONOMIC_RULES = loadJson("economia/rules.json");
const ECONOMIC_CATALOGS = loadJson("economia/catalogs.json");
const dataDirectory = path.join(__dirname, "..", "data");
const ACCESS_DENIED_ENTITY = "Acceso restringido a otra entidad";
const ENTITY_NOT_FOUND = "Entidad no encontrada";
const ROLE_UNAUTHORIZED = "Rol no autorizado";
const IOT_RANGE_ERROR = "Trama IoT fuera de rango";
const SQL_ENTITY_BY_ID = "SELECT * FROM entidades WHERE id = ?";

fs.mkdirSync(dataDirectory, { recursive: true });

const database = new DatabaseSync(
  path.join(dataDirectory, "reciclave.sqlite"),
);

function loadJson(relativePath) {
  const absolutePath = path.join(__dirname, "..", relativePath);
  return JSON.parse(fs.readFileSync(absolutePath, "utf8"));
}

function createUuid() {
  return crypto.randomUUID();
}

function timestampNow() {
  return new Date().toISOString();
}

function sendJson(response, status, body) {
  const payload = JSON.stringify(body);

  response.writeHead(status, {
    "Content-Type": "application/json",
    "Content-Length": Buffer.byteLength(payload),
    "Cache-Control": "no-store",
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Headers": "Authorization,Content-Type",
    "Access-Control-Allow-Methods": "GET,POST,PATCH,OPTIONS",
  });
  response.end(payload);
}

async function readJson(request) {
  let body = "";

  for await (const chunk of request) {
    body += chunk;
  }

  if (!body) {
    return {};
  }

  try {
    return JSON.parse(body);
  } catch {
    return null;
  }
}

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

function monthUsage(entityId) {
  const monthPrefix = new Date().toISOString().slice(0, 7);
  const emissionRow = database.prepare(`
    SELECT COALESCE(SUM(cantidad_entera), 0) AS total
    FROM movimientos
    WHERE titular_id = ?
      AND tipo = 'emision'
      AND substr(timestamp, 1, 7) = ?
  `).get(entityId, monthPrefix);
  const redemptionRow = database.prepare(`
    SELECT COALESCE(SUM(cantidad_entera), 0) AS total
    FROM movimientos
    WHERE titular_id = ?
      AND tipo = 'canje'
      AND substr(timestamp, 1, 7) = ?
  `).get(entityId, monthPrefix);

  return {
    emision: Number(emissionRow.total),
    canje: Number(redemptionRow.total),
  };
}

function balance(entityId) {
  const movements = database.prepare(`
    SELECT tipo, cantidad_entera
    FROM movimientos
    WHERE titular_tipo = 'entidad'
      AND titular_id = ?
    ORDER BY timestamp, id
  `).all(entityId);

  let total = 0;

  for (const movement of movements) {
    total = applyMovementToBalance(total, movement);
    if (total < 0) {
      return null;
    }
  }

  return total;
}

function applyMovementToBalance(currentBalance, movement) {
  if (movement.tipo === "emision") {
    return currentBalance + movement.cantidad_entera;
  }

  if (movement.tipo === "reverso_canje") {
    return currentBalance + movement.cantidad_entera;
  }

  return currentBalance - movement.cantidad_entera;
}

function auditAction({ actorId, role, action, target, payload }) {
  database.prepare(`
    INSERT INTO auditoria(
      actor_id,
      rol,
      accion,
      entidad_objetivo,
      payload_diff,
      timestamp
    )
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(
    actorId,
    role,
    action,
    target || null,
    JSON.stringify(payload || {}),
    timestampNow(),
  );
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

async function registerPickup(request, response, user) {
  if (!isPickupOperator(user)) {
    sendJson(response, 403, { error: ROLE_UNAUTHORIZED });
    return;
  }

  const body = await readJson(request);

  if (!body || typeof body !== "object") {
    sendJson(response, 400, { error: "JSON invalido" });
    return;
  }

  if (!body.clave_idempotencia) {
    sendJson(response, 400, { error: "Falta clave_idempotencia" });
    return;
  }

  const repeatedResult = findRepeatedPickup(body);
  if (repeatedResult) {
    sendJson(response, repeatedResult.status, repeatedResult.body);
    return;
  }

  const validationError = validatePickupBody(body);
  if (validationError) {
    sendJson(response, validationError.status, {
      error: validationError.message,
    });
    return;
  }

  const point = database.prepare(
    "SELECT * FROM puntos WHERE id = ?",
  ).get(body.punto_id);

  if (!point) {
    sendJson(response, 404, { error: "Punto no encontrado" });
    return;
  }

  if (body.titular_id && body.titular_id !== point.entidad_id) {
    sendJson(response, 422, {
      error: "titular_id no coincide con Punto.entidad_id",
    });
    return;
  }

  const tokens = calculatePickupTokens(body);
  if (tokens === null) {
    sendJson(response, 422, {
      error: "tokens_emitidos menor a 1",
    });
    return;
  }

  const entity = database.prepare(SQL_ENTITY_BY_ID).get(point.entidad_id);
  const usage = monthUsage(entity.id);

  if (usage.emision + tokens > entity.tope_emision_mensual) {
    sendJson(response, 409, {
      error: "Tope mensual de emision excedido",
    });
    return;
  }

  const created = createPickupRecord({ body, point, entity, tokens, user });
  sendJson(response, 201, created);
}

function isPickupOperator(user) {
  return user.rol === "chofer_operador" || user.rol === "administrador";
}

function findRepeatedPickup(body) {
  const existing = database.prepare(`
    SELECT *
    FROM retiros
    WHERE clave_idempotencia = ?
  `).get(body.clave_idempotencia);

  if (!existing) {
    return null;
  }

  const storedPayload = JSON.parse(existing.fotos).payload;
  if (JSON.stringify(storedPayload) !== JSON.stringify(body)) {
    return {
      status: 409,
      body: { error: "clave_idempotencia duplicada con distinto cuerpo" },
    };
  }

  const movement = database.prepare(`
    SELECT id
    FROM movimientos
    WHERE referencia_tipo = 'retiro_pesaje'
      AND referencia_id = ?
  `).get(existing.id);

  return {
    status: 200,
    body: {
      id: existing.id,
      idempotente_repetido: true,
      punto_id: existing.punto_id,
      titular_id: existing.titular_id,
      titular_tipo: "entidad",
      material: existing.material,
      peso_neto_kg: existing.peso_neto_kg,
      calidad: existing.calidad,
      tasa_tokens_por_10kg: getRate(existing.tasa_id).tasa_por_10kg,
      tokens_emitidos: existing.tokens_emitidos,
      saldo_resultante_entidad: balance(existing.titular_id),
      tope_mensual_aplicado: false,
      seleccionado_auditoria: Boolean(existing.seleccionado_auditoria),
      estado_envio: existing.estado_envio,
      movimiento_id: movement?.id || null,
    },
  };
}

function validatePickupBody(body) {
  const validScalePhoto = body.fotos?.bascula?.object_key &&
    body.fotos?.bascula?.sha256;
  const validMaterialPhoto = body.fotos?.material?.object_key &&
    body.fotos?.material?.sha256;

  if (!validScalePhoto || !validMaterialPhoto) {
    return {
      status: 400,
      message: "Se requieren fotos bascula y material",
    };
  }

  const weight = Number(body.peso_neto_kg);
  const quality = Number(body.calidad);
  const validWeight = Number.isFinite(weight) && weight >= 0.1 && weight <= 200;
  const validQuality = [1, 0.5].includes(quality);

  if (!validWeight || !validQuality) {
    return {
      status: 422,
      message: "Peso o calidad fuera de rango",
    };
  }

  if (!getRateByMaterial(body.material)) {
    return {
      status: 422,
      message: "Material no habilitado",
    };
  }

  return null;
}

function getRate(rateId) {
  return database.prepare(
    "SELECT * FROM tasas WHERE id = ?",
  ).get(rateId);
}

function getRateByMaterial(material) {
  return database.prepare(
    "SELECT * FROM tasas WHERE material = ?",
  ).get(material);
}

function calculatePickupTokens(body) {
  const rate = getRateByMaterial(body.material);
  if (!rate) {
    return null;
  }

  const tokens = Math.round(
    (Number(body.peso_neto_kg) / 10) *
    rate.tasa_por_10kg *
    Number(body.calidad),
  );

  return tokens >= 1 ? tokens : null;
}

function createPickupRecord({ body, point, entity, tokens, user }) {
  const auditCount = database.prepare(
    "SELECT COUNT(*) AS total FROM retiros",
  ).get().total + 1;
  const selectedForAudit = auditCount % 10 === 0;
  const pickupId = createUuid();
  const movementId = createUuid();
  const currentBalance = balance(entity.id) || 0;
  const resultingBalance = currentBalance + tokens;
  const evidence = { ...body.fotos, payload: body };

  runTransaction(() => {
    database.prepare(`
      INSERT INTO retiros(
        id,
        clave_idempotencia,
        punto_id,
        titular_id,
        timestamp,
        operador_id,
        material,
        peso_neto_kg,
        calidad,
        fotos,
        tokens_emitidos,
        tasa_id,
        estado_envio,
        seleccionado_auditoria,
        secuencia_global
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      pickupId,
      body.clave_idempotencia,
      point.id,
      entity.id,
      body.timestamp_captura_local || timestampNow(),
      user.sub,
      body.material,
      Number(body.peso_neto_kg),
      Number(body.calidad),
      JSON.stringify(evidence),
      tokens,
      getRateByMaterial(body.material).id,
      selectedForAudit ? "en_auditoria" : "acreditado",
      selectedForAudit ? 1 : 0,
      auditCount,
    );

    insertMovement({
      id: movementId,
      entityId: entity.id,
      type: "emision",
      amount: tokens,
      referenceType: "retiro_pesaje",
      referenceId: pickupId,
      resultingBalance,
      timestamp: body.timestamp_captura_local || timestampNow(),
    });
  });

  auditAction({
    actorId: user.sub,
    role: user.rol,
    action: "retiro_pesaje",
    target: entity.id,
    payload: {
      id: pickupId,
      clave_idempotencia: body.clave_idempotencia,
      selected: selectedForAudit,
      tokens,
    },
  });

  return {
    id: pickupId,
    idempotente_repetido: false,
    punto_id: point.id,
    titular_id: entity.id,
    titular_tipo: "entidad",
    material: body.material,
    peso_neto_kg: Number(body.peso_neto_kg),
    calidad: Number(body.calidad),
    tasa_tokens_por_10kg: getRateByMaterial(body.material).tasa_por_10kg,
    tokens_emitidos: tokens,
    saldo_resultante_entidad: resultingBalance,
    tope_mensual_aplicado: false,
    seleccionado_auditoria: selectedForAudit,
    estado_envio: selectedForAudit ? "en_auditoria" : "acreditado",
    movimiento_id: movementId,
  };
}

function runTransaction(operation) {
  database.exec("BEGIN IMMEDIATE");

  try {
    operation();
    database.exec("COMMIT");
  } catch (error) {
    database.exec("ROLLBACK");
    throw error;
  }
}

function insertMovement({
  id,
  entityId,
  type,
  amount,
  referenceType,
  referenceId,
  resultingBalance,
  timestamp,
}) {
  database.prepare(`
    INSERT INTO movimientos(
      id,
      titular_tipo,
      titular_id,
      tipo,
      cantidad_entera,
      referencia_tipo,
      referencia_id,
      saldo_resultante,
      timestamp
    )
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    id,
    "entidad",
    entityId,
    type,
    amount,
    referenceType,
    referenceId,
    resultingBalance,
    timestamp,
  );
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

function listRoutes(request, response, user, url) {
  if (user.rol !== "administrador" &&
      user.rol !== "chofer_operador") {
    sendJson(response, 403, { error: ROLE_UNAUTHORIZED });
    return;
  }

  const filters = buildRouteFilters(url, user);
  const routes = database.prepare(filters.query).all(...filters.parameters);

  sendJson(response, 200, {
    rutas: routes.map(routeToResponse),
  });
}

function buildRouteFilters(url, user) {
  let query = "SELECT * FROM rutas WHERE 1 = 1";
  const parameters = [];

  const date = url.searchParams.get("fecha");
  if (date) {
    query += " AND fecha = ?";
    parameters.push(date);
  }

  const state = url.searchParams.get("estado");
  if (state) {
    query += " AND estado = ?";
    parameters.push(state);
  }

  if (user.rol === "chofer_operador") {
    query += " AND chofer_id = ?";
    parameters.push(user.sub);
  }

  return { query, parameters };
}

function routeToResponse(route) {
  const points = JSON.parse(route.puntos);
  const orderedNames = JSON.parse(route.orden_ruta);
  const stops = orderedNames.map((name, index) => ({
    secuencia: index + 1,
    tipo: "punto",
    punto_id: points[index]?.id,
    nombre: name,
    ocupacion_pct: points[index]?.ocupacion_pct,
  }));

  return {
    id: route.id,
    fecha: route.fecha,
    chofer_id: route.chofer_id,
    estado: route.estado,
    distancia_estimada_km: route.distancia_estimada_km,
    orden: [
      {
        secuencia: 0,
        tipo: "planta",
        nombre: "Planta procesadora",
        latitud: 10.3815,
        longitud: -66.97,
      },
      ...stops,
      {
        secuencia: stops.length + 1,
        tipo: "planta",
        nombre: "Planta procesadora",
        latitud: 10.3815,
        longitud: -66.97,
      },
    ],
    fuente_ruteo: "osrm_local",
  };
}

async function updateRouteStatus(request, response, user, routeId) {
  const route = database.prepare(
    "SELECT * FROM rutas WHERE id = ?",
  ).get(routeId);

  if (!route) {
    sendJson(response, 404, { error: "Ruta no encontrada" });
    return;
  }

  const authorizationError = validateRouteUpdateAuthorization(user, route);
  if (authorizationError) {
    sendJson(response, authorizationError.status, {
      error: authorizationError.message,
    });
    return;
  }

  const body = await readJson(request);
  if (!body || !body.estado) {
    sendJson(response, 400, { error: "Falta estado" });
    return;
  }

  const transitionError = validateRouteTransition({
    currentState: route.estado,
    nextState: body.estado,
    user,
  });

  if (transitionError) {
    sendJson(response, transitionError.status, {
      error: transitionError.message,
    });
    return;
  }

  const updatedAt = timestampNow();
  database.prepare(`
    UPDATE rutas
    SET estado = ?, observacion = ?, updated_at = ?
    WHERE id = ?
  `).run(body.estado, body.observacion || null, updatedAt, routeId);

  auditAction({
    actorId: user.sub,
    role: user.rol,
    action: "ruta_estado",
    target: routeId,
    payload: {
      estado: body.estado,
      observacion: body.observacion || null,
    },
  });

  sendJson(response, 200, {
    id: routeId,
    estado: body.estado,
    updated_at: updatedAt,
  });
}

function validateRouteUpdateAuthorization(user, route) {
  if (user.rol === "chofer_operador" &&
      route.chofer_id !== user.sub) {
    return {
      status: 403,
      message: "Chofer no asignado a esta ruta",
    };
  }

  if (user.rol !== "chofer_operador" && user.rol !== "administrador") {
    return {
      status: 403,
      message: ROLE_UNAUTHORIZED,
    };
  }

  return null;
}

function validateRouteTransition({ currentState, nextState, user }) {
  if (nextState === "cancelada" && user.rol !== "administrador") {
    return {
      status: 403,
      message: "Solo administrador puede cancelar",
    };
  }

  const allowedTransitions = {
    pendiente: ["en_curso", "cancelada"],
    en_curso: ["completada", "cancelada"],
    completada: ["completada"],
    cancelada: ["cancelada"],
  };

  if (!allowedTransitions[currentState]?.includes(nextState)) {
    return {
      status: 409,
      message: "Transicion de estado invalida",
    };
  }

  return null;
}

async function requestRedemption(request, response, user) {
  if (!isRedemptionRole(user)) {
    sendJson(response, 403, { error: ROLE_UNAUTHORIZED });
    return;
  }

  const body = await readJson(request);
  if (!body) {
    sendJson(response, 400, { error: "JSON invalido" });
    return;
  }

  const validationError = validateRedemptionBody(body);
  if (validationError) {
    sendJson(response, validationError.status, {
      error: validationError.message,
    });
    return;
  }

  const entity = database.prepare(SQL_ENTITY_BY_ID).get(body.entidad_id);

  if (!entity) {
    sendJson(response, 404, { error: ENTITY_NOT_FOUND });
    return;
  }

  if (!mayAccessEntity(user, entity.id) ||
      (user.rol !== "administrador" &&
       user.entidad_id !== entity.id)) {
    sendJson(response, 403, {
      error: "Entidad ajena al representante",
    });
    return;
  }

  if (!catalogItemExists(entity.tipo, body.catalogo_item_id)) {
    sendJson(response, 409, {
      error: "Catalogo incompatible con modalidad",
    });
    return;
  }

  const repeated = findRepeatedRedemption(body, entity);
  if (repeated) {
    sendJson(response, repeated.status, repeated.body);
    return;
  }

  const balanceError = validateRedemptionBalance(body, entity);
  if (balanceError) {
    sendJson(response, 409, { error: balanceError });
    return;
  }

  const result = createRedemption(body, entity, user);
  sendJson(response, 201, result);
}

function isRedemptionRole(user) {
  const roles = [
    "jefe_comunal",
    "enlace_empresarial",
    "representante_educativo",
    "administrador",
  ];
  return roles.includes(user.rol);
}

function validateRedemptionBody(body) {
  const requiredFields = [
    body.clave_idempotencia,
    body.entidad_id,
    body.catalogo_item_id,
    body.tipo_beneficio_servicio,
  ];
  const missingField = requiredFields.some((value) => !value);

  if (missingField || !Number.isInteger(body.cantidad)) {
    return {
      status: 400,
      message: "Campos requeridos incompletos",
    };
  }

  return null;
}

function catalogItemExists(modality, itemId) {
  const catalogKey = {
    comunal: "communal",
    empresarial: "empresarial",
    educativa: "educativa",
  }[modality];
  const catalog = ECONOMIC_CATALOGS[catalogKey] || [];

  return catalog.some((item) => item.id === itemId);
}

function findRepeatedRedemption(body, entity) {
  const existing = database.prepare(`
    SELECT *
    FROM canjes
    WHERE clave_idempotencia = ?
  `).get(body.clave_idempotencia);

  if (!existing) {
    return null;
  }

  const movement = database.prepare(`
    SELECT id
    FROM movimientos
    WHERE referencia_tipo = 'canje'
      AND referencia_id = ?
  `).get(existing.id);

  return {
    status: 200,
    body: {
      id: existing.id,
      entidad_id: existing.titular_id,
      modalidad: entity.tipo,
      tipo_beneficio_servicio: existing.tipo_beneficio_servicio,
      cantidad: existing.cantidad,
      equivalente_usd: existing.cantidad / 100,
      clave_canje: existing.clave_canje,
      estado: existing.estado,
      saldo_resultante: balance(entity.id),
      movimiento_id: movement?.id || null,
      idempotente_repetido: true,
    },
  };
}

function validateRedemptionBalance(body, entity) {
  const currentBalance = balance(entity.id) || 0;

  if (body.cantidad <= 0 || body.cantidad > currentBalance) {
    return "Saldo insuficiente";
  }

  const usage = monthUsage(entity.id).canje;
  if (usage + body.cantidad > entity.tope_canje_mensual) {
    return "Tope mensual de canje excedido";
  }

  return null;
}

function createRedemption(body, entity, user) {
  const id = createUuid();
  const movementId = createUuid();
  const key = `SVC-${crypto.randomBytes(3).toString("hex").toUpperCase()}`;
  const resultingBalance =
    (balance(entity.id) || 0) - body.cantidad;

  runTransaction(() => {
    database.prepare(`
      INSERT INTO canjes(
        id,
        clave_idempotencia,
        titular_id,
        catalogo_item_id,
        tipo_beneficio_servicio,
        cantidad,
        clave_canje,
        estado,
        timestamp
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      id,
      body.clave_idempotencia,
      entity.id,
      body.catalogo_item_id,
      body.tipo_beneficio_servicio,
      body.cantidad,
      key,
      "clave_emitida",
      timestampNow(),
    );

    insertMovement({
      id: movementId,
      entityId: entity.id,
      type: "canje",
      amount: body.cantidad,
      referenceType: "canje",
      referenceId: id,
      resultingBalance,
      timestamp: timestampNow(),
    });
  });

  auditAction({
    actorId: user.sub,
    role: user.rol,
    action: "canje_institucional",
    target: entity.id,
    payload: {
      id,
      cantidad: body.cantidad,
      clave_canje: key,
    },
  });

  return {
    id,
    entidad_id: entity.id,
    modalidad: entity.tipo,
    tipo_beneficio_servicio: body.tipo_beneficio_servicio,
    cantidad: body.cantidad,
    equivalente_usd: body.cantidad / 100,
    clave_canje: key,
    estado: "clave_emitida",
    saldo_resultante: resultingBalance,
    movimiento_id: movementId,
    idempotente_repetido: false,
  };
}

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

function getEconomyConfiguration(request, response, user) {
  if (user.rol !== "administrador") {
    sendJson(response, 403, {
      error: "Solo administrador puede consultar configuracion economica",
    });
    return;
  }

  sendJson(response, 200, {
    rules: ECONOMIC_RULES,
    catalogs: ECONOMIC_CATALOGS,
  });
}

async function reversal(request, response, user) {
  if (user.rol !== "administrador") {
    sendJson(response, 403, {
      error: "Solo administrador puede reversar movimientos",
    });
    return;
  }

  const body = await readJson(request);
  if (!body?.movimiento_id ||
      !body.motivo ||
      typeof body.motivo !== "string") {
    sendJson(response, 400, {
      error: "movimiento_id y motivo son requeridos",
    });
    return;
  }

  const original = database.prepare(
    "SELECT * FROM movimientos WHERE id = ?",
  ).get(body.movimiento_id);

  if (!original) {
    sendJson(response, 404, {
      error: "Movimiento original no encontrado",
    });
    return;
  }

  const repeated = findRepeatedReversal(body.movimiento_id);
  if (repeated) {
    sendJson(response, 200, {
      idempotente_repetido: true,
      movimiento_id: repeated.id,
    });
    return;
  }

  const currentBalance = balance(original.titular_id);
  if (currentBalance === null) {
    sendJson(response, 409, { error: "Saldo actual invalido" });
    return;
  }

  const reversalType = getReversalType(original.tipo);
  const validationError = validateReversal({
    reversalType,
    currentBalance,
    amount: original.cantidad_entera,
  });

  if (validationError) {
    sendJson(response, 409, { error: validationError });
    return;
  }

  const resultingBalance = calculateReversalBalance({
    reversalType,
    currentBalance,
    amount: original.cantidad_entera,
  });
  const reversalId = createUuid();

  runTransaction(() => {
    insertMovement({
      id: reversalId,
      entityId: original.titular_id,
      type: reversalType,
      amount: original.cantidad_entera,
      referenceType: "reverso",
      referenceId: body.movimiento_id,
      resultingBalance,
      timestamp: timestampNow(),
    });
  });

  auditAction({
    actorId: user.sub,
    role: user.rol,
    action: reversalType,
    target: original.titular_id,
    payload: {
      movimiento_original: body.movimiento_id,
      motivo: body.motivo,
    },
  });

  sendJson(response, 201, {
    id: reversalId,
    tipo: reversalType,
    cantidad_entera: original.cantidad_entera,
    movimiento_original: body.movimiento_id,
    motivo: body.motivo,
    saldo_resultante: resultingBalance,
  });
}

function findRepeatedReversal(movementId) {
  return database.prepare(`
    SELECT id
    FROM movimientos
    WHERE referencia_tipo = 'reverso'
      AND referencia_id = ?
  `).get(movementId);
}

function getReversalType(originalType) {
  return originalType === "emision"
    ? "reverso_emision"
    : "reverso_canje";
}

function validateReversal({ reversalType, currentBalance, amount }) {
  if (reversalType === "reverso_emision" &&
      currentBalance < amount) {
    return "El reverso dejaría el saldo negativo";
  }

  return null;
}

function calculateReversalBalance({ reversalType, currentBalance, amount }) {
  if (reversalType === "reverso_emision") {
    return currentBalance - amount;
  }

  return currentBalance + amount;
}

function createServer() {
  return http.createServer(async (request, response) => {
    if (request.method === "OPTIONS") {
      sendJson(response, 204, {});
      return;
    }

    const url = new URL(request.url, "http://localhost");

    if (url.pathname === "/api/auth/login" &&
        request.method === "POST") {
      await login(request, response);
      return;
    }

    const user = authenticateRequest(request);
    if (!user) {
      sendJson(response, 401, {
        error: "Token ausente, expirado o invalido",
      });
      return;
    }

    await routeAuthenticatedRequest({
      request,
      response,
      user,
      url,
    });
  });
}

const AUTHENTICATED_ROUTES = [
  {
    method: "GET",
    pattern: /^\/api\/puntos$/,
    handler: ({ request, response, user, url }) =>
      listPoints(request, response, user, url),
  },
  {
    method: "GET",
    pattern: /^\/api\/entidades\/([^/]+)\/estado$/,
    handler: ({ request, response, user, url }, match) =>
      getEntityState(
        request,
        response,
        user,
        url,
        decodeURIComponent(match[1]),
      ),
  },
  {
    method: "GET",
    pattern: /^\/api\/entidades\/([^/]+)\/movimientos$/,
    handler: ({ request, response, user, url }, match) =>
      listEntityMovements(
        request,
        response,
        user,
        url,
        decodeURIComponent(match[1]),
      ),
  },
  {
    method: "POST",
    pattern: /^\/api\/retiros-pesaje$/,
    handler: ({ request, response, user }) =>
      registerPickup(request, response, user),
  },
  {
    method: "GET",
    pattern: /^\/api\/rutas$/,
    handler: ({ request, response, user, url }) =>
      listRoutes(request, response, user, url),
  },
  {
    method: "PATCH",
    pattern: /^\/api\/rutas\/([^/]+)\/estado$/,
    handler: ({ request, response, user }, match) =>
      updateRouteStatus(
        request,
        response,
        user,
        decodeURIComponent(match[1]),
      ),
  },
  {
    method: "POST",
    pattern: /^\/api\/canjes-institucionales$/,
    handler: ({ request, response, user }) =>
      requestRedemption(request, response, user),
  },
  {
    method: "POST",
    pattern: /^\/api\/lecturas$/,
    handler: ({ request, response, user }) =>
      ingestReading(request, response, user),
  },
  {
    method: "GET",
    pattern: /^\/api\/economia\/configuracion$/,
    handler: ({ response, user }) =>
      getEconomyConfiguration({}, response, user),
  },
  {
    method: "POST",
    pattern: /^\/api\/movimientos\/reverso$/,
    handler: ({ request, response, user }) =>
      reversal(request, response, user),
  },
  {
    method: "POST",
    pattern:
      /^\/api\/(?:entregas-individuales|canjes-individuales)$/,
    handler: ({ response }) =>
      sendJson(response, 403, { error: "PHASE_PILOT_ONLY" }),
  },
];

async function routeAuthenticatedRequest(context) {
  for (const route of AUTHENTICATED_ROUTES) {
    if (route.method !== context.request.method) {
      continue;
    }

    const match = route.pattern.exec(context.url.pathname);
    if (!match) {
      continue;
    }

    await route.handler(context, match);
    return;
  }

  sendJson(context.response, 404, {
    error: "Endpoint no encontrado",
  });
}

if (require.main === module) {
  if (!fs.existsSync(path.join(dataDirectory, "reciclave.sqlite"))) {
    require("./seed");
  }

  createServer().listen(PORT, "0.0.0.0", () => {
    process.stdout.write(
      `ReciclaVe I2 escuchando en http://0.0.0.0:${PORT} (${SYSTEM_PHASE})\n`,
    );
  });
}

module.exports = {
  createServer,
  db: database,
};
