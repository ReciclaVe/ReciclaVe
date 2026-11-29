"use strict";

module.exports = function createRouteHandlers(context) {
  const { database, sendJson, readJson, timestampNow, auditAction, ROLE_UNAUTHORIZED } = context;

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

  return {
    listRoutes,
    updateRouteStatus,
  };
};
