"use strict";

const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const { DatabaseSync } = require("node:sqlite");
const createAuthHandlers = require("./handlers/auth");
const createLedgerService = require("./handlers/ledger");
const createPointHandlers = require("./handlers/points");
const createPickupHandlers = require("./handlers/pickups");
const createRouteHandlers = require("./handlers/routes");
const createRedemptionHandlers = require("./handlers/redemptions");
const createReadingHandlers = require("./handlers/readings");
const createEconomyHandlers = require("./handlers/economy");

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
  listPoints,
  getEntityState,
  listEntityMovements,
  registerPickup,
  listRoutes,
  updateRouteStatus,
  requestRedemption,
  ingestReading,
  getEconomyConfiguration,
  reversal,
} = {
  ...authHandlers,
  ...createPointHandlers(handlerContext),
  ...createPickupHandlers(handlerContext),
  ...createRouteHandlers(handlerContext),
  ...createRedemptionHandlers(handlerContext),
  ...createReadingHandlers(handlerContext),
  ...createEconomyHandlers(handlerContext),
};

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
