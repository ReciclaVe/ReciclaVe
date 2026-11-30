"use strict";

const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const { createDatabase } = require("./db");
const { runSeed } = require("./seed");
const createAuthHandlers = require("./handlers/auth");
const createLedgerService = require("./handlers/ledger");
const createPointHandlers = require("./handlers/points");
const createPickupHandlers = require("./handlers/pickups");
const createRouteHandlers = require("./handlers/routes");
const createRedemptionHandlers = require("./handlers/redemptions");
const createReadingHandlers = require("./handlers/readings");
const createEconomyHandlers = require("./handlers/economy");
const createDeviceHandlers = require("./handlers/devices");
const createTelemetryHandlers = require("./handlers/telemetry");

const PORT = Number(process.env.PORT || 3001);
const DEFAULT_JWT_SECRET = "reciclave-demo-change-in-production";
const JWT_SECRET =
  process.env.RECICLAVE_JWT_SECRET ||
  DEFAULT_JWT_SECRET;
if (
  process.env.NODE_ENV === "production" &&
  (JWT_SECRET === DEFAULT_JWT_SECRET || JWT_SECRET.length < 32)
) {
  throw new Error(
    "RECICLAVE_JWT_SECRET must be set to at least 32 characters in production",
  );
}
const SYSTEM_PHASE = process.env.RECICLAVE_PHASE || "piloto";
const ECONOMIC_RULES = loadJson("economia/rules.json");
const ECONOMIC_CATALOGS = loadJson("economia/catalogs.json");
const indexHtmlPath = path.join(__dirname, "..", "index.html");
const ACCESS_DENIED_ENTITY = "Acceso restringido a otra entidad";
const ENTITY_NOT_FOUND = "Entidad no encontrada";
const ROLE_UNAUTHORIZED = "Rol no autorizado";
const IOT_RANGE_ERROR = "Trama IoT fuera de rango";
const SQL_ENTITY_BY_ID = "SELECT * FROM entidades WHERE id = ?";

const database = createDatabase();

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
    "Access-Control-Allow-Headers": "Authorization,Content-Type,X-Device-Token,x-api-key",
    "Access-Control-Allow-Methods": "GET,POST,PATCH,OPTIONS",
  });
  response.end(payload);
}

function sendIndexHtml(response) {
  if (!fs.existsSync(indexHtmlPath)) {
    sendJson(response, 404, { error: "Interfaz no encontrada" });
    return;
  }

  const html = fs.readFileSync(indexHtmlPath, "utf8");
  response.writeHead(200, {
    "Content-Type": "text/html; charset=utf-8",
    "Content-Length": Buffer.byteLength(html),
    "Cache-Control": "no-store",
  });
  response.end(html);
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

const sharedContext = {
  database,
  SYSTEM_PHASE,
  JWT_SECRET,
  sendJson,
  readJson,
  createUuid,
  timestampNow,
  ACCESS_DENIED_ENTITY,
  ENTITY_NOT_FOUND,
  ROLE_UNAUTHORIZED,
  IOT_RANGE_ERROR,
  SQL_ENTITY_BY_ID,
  ECONOMIC_RULES,
  ECONOMIC_CATALOGS,
};
const ledger = createLedgerService(sharedContext);
const authHandlers = createAuthHandlers(sharedContext);
const handlerContext = {
  ...sharedContext,
  ...ledger,
  ...authHandlers,
};
const {
  login,
  authenticateRequest,
  getCurrentSession,
  listPoints,
  getEntityState,
  listEntityMovements,
  registerPickup,
  createRoute,
  listRoutes,
  updateRouteStatus,
  listEntityRedemptions,
  requestRedemption,
  ingestReading,
  getEconomyConfiguration,
  listRates,
  reversal,
  listDevices,
  registerDevice,
  updateDeviceStatus,
  receiveTelemetry,
  listTelemetry,
} = {
  ...authHandlers,
  ...createPointHandlers(handlerContext),
  ...createPickupHandlers(handlerContext),
  ...createRouteHandlers(handlerContext),
  ...createRedemptionHandlers(handlerContext),
  ...createReadingHandlers(handlerContext),
  ...createEconomyHandlers(handlerContext),
  ...createDeviceHandlers(handlerContext),
  ...createTelemetryHandlers(handlerContext),
};

function isDeviceAllowedRoute(request, url) {
  return request.method === "POST" && url.pathname === "/api/lecturas";
}

async function handlePublicRoute(request, response, url) {
  if (request.method === "GET" &&
      (url.pathname === "/" || url.pathname === "/index.html")) {
    sendIndexHtml(response);
    return true;
  }

  if (request.method === "GET" && url.pathname === "/api/health") {
    sendJson(response, 200, {
      ok: true,
      driver: database.driver,
      phase: SYSTEM_PHASE,
    });
    return true;
  }

  if (url.pathname === "/api/auth/login" && request.method === "POST") {
    await login(request, response);
    return true;
  }

  if (url.pathname === "/api/v1/telemetria" && request.method === "POST") {
    await receiveTelemetry(request, response);
    return true;
  }

  return false;
}

function createServer() {
  return http.createServer(async (request, response) => {
    try {
      if (request.method === "OPTIONS") {
        sendJson(response, 204, {});
        return;
      }

      const url = new URL(request.url, "http://localhost");
      if (await handlePublicRoute(request, response, url)) {
        return;
      }

      const user = await authenticateRequest(request);
      if (!user) {
        sendJson(response, 401, {
          error: "Token ausente, expirado o invalido",
        });
        return;
      }

      if (user.is_device && !isDeviceAllowedRoute(request, url)) {
        sendJson(response, 403, {
          error: "Dispositivo IoT solo autorizado para POST /api/lecturas",
        });
        return;
      }

      await routeAuthenticatedRequest({
        request,
        response,
        user,
        url,
      });
    } catch (error) {
      console.error("Error procesando solicitud:", error);
      if (!response.headersSent) {
        sendJson(response, 500, { error: "Error interno del servidor" });
      }
    }
  });
}

const AUTHENTICATED_ROUTES = [
  {
    method: "GET",
    pattern: /^\/api\/auth\/me$/,
    handler: ({ request, response, user }) =>
      getCurrentSession(request, response, user),
  },
  {
    method: "GET",
    pattern: /^\/api\/tasas$/,
    handler: ({ request, response, user }) =>
      listRates(request, response, user),
  },
  {
    method: "GET",
    pattern: /^\/api\/dispositivos-iot$/,
    handler: ({ request, response, user }) =>
      listDevices(request, response, user),
  },
  {
    method: "POST",
    pattern: /^\/api\/dispositivos-iot$/,
    handler: ({ request, response, user }) =>
      registerDevice(request, response, user),
  },
  {
    method: "PATCH",
    pattern: /^\/api\/dispositivos-iot\/([^/]+)\/estado$/,
    handler: ({ request, response, user }, match) =>
      updateDeviceStatus(
        request,
        response,
        user,
        decodeURIComponent(match[1]),
      ),
  },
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
    method: "POST",
    pattern: /^\/api\/rutas$/,
    handler: ({ request, response, user }) =>
      createRoute(request, response, user),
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
    method: "GET",
    pattern: /^\/api\/entidades\/([^/]+)\/canjes$/,
    handler: ({ request, response, user }, match) =>
      listEntityRedemptions(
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
    method: "GET",
    pattern: /^\/api\/v1\/telemetria$/,
    handler: ({ request, response, user, url }) =>
      listTelemetry(request, response, user, url),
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

async function bootstrapDatabase() {
  await database.ensureSchema();
  if (process.env.RECICLAVE_AUTO_SEED === "false") {
    return;
  }

  const row = await database.get("SELECT COUNT(*) AS total FROM usuarios");
  if (Number(row?.total || 0) === 0) {
    await runSeed({ db: database, reset: false });
  }
}

if (require.main === module) {
  bootstrapDatabase()
    .then(() => {
      createServer().listen(PORT, "0.0.0.0", () => {
        process.stdout.write(
          `ReciclaVe I2 escuchando en http://0.0.0.0:${PORT} (${SYSTEM_PHASE} · ${database.driver})\n`,
        );
      });
    })
    .catch((error) => {
      console.error("Error inicializando base de datos:", error);
      process.exit(1);
    });
}

module.exports = {
  createServer,
  db: database,
};
