"use strict";

module.exports = function createRouteHandlers(context) {
  const { database, sendJson, readJson, createUuid, timestampNow, auditAction, ROLE_UNAUTHORIZED } = context;

  async function createRoute(request, response, user) {
    if (user.rol !== "administrador") {
      sendJson(response, 403, { error: ROLE_UNAUTHORIZED });
      return;
    }

    const body = await readJson(request);
    if (!body || !Array.isArray(body.puntos) || body.puntos.length === 0) {
      sendJson(response, 400, { error: "Se requiere al menos un punto en la ruta" });
      return;
    }

    const driver = await resolveDriver(body.chofer_id);
    if (!driver) {
      sendJson(response, 404, { error: "Chofer operador no encontrado" });
      return;
    }

    const points = await loadRoutePoints(body.puntos);
    if (points.length === 0) {
      sendJson(response, 404, { error: "Ningun punto valido encontrado" });
      return;
    }

    const id = createUuid();
    const today = (body.fecha || timestampNow()).slice(0, 10);
    const distanceKm = Number(body.distancia_estimada_km) || 0;
    const orderedNames = points.map((p) => p.nombre);
    const serializedPoints = points.map((p) => ({
      id: p.id,
      nombre: p.nombre,
      sector: p.sector,
      entidad_id: p.entidad_id,
      latitud: p.latitud,
      longitud: p.longitud,
      ocupacion_pct: p.ocupacion_pct,
    }));

    await database.run(`
      INSERT INTO rutas(id, fecha, puntos, orden_ruta, distancia_estimada_km, chofer_id, estado, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, 'pendiente', ?)
    `, [
      id,
      today,
      JSON.stringify(serializedPoints),
      JSON.stringify(orderedNames),
      distanceKm,
      driver.id,
      timestampNow(),
    ]);

    await auditAction({
      actorId: user.sub,
      role: user.rol,
      action: "ruta_creada",
      target: id,
      payload: { chofer_id: driver.id, total_paradas: points.length },
    });

    const created = await database.get("SELECT * FROM rutas WHERE id = ?", [id]);
    sendJson(response, 201, await routeToResponse(created));
  }

  async function resolveDriver(driverId) {
    if (driverId) {
      return database.get(
        "SELECT id FROM usuarios WHERE id = ? AND rol = 'chofer_operador'",
        [driverId],
      );
    }

    return database.get(
      "SELECT id FROM usuarios WHERE rol = 'chofer_operador' AND estado = 'activo' LIMIT 1",
    );
  }

  async function loadRoutePoints(pointIds) {
    const loaded = [];
    for (const pid of pointIds) {
      const point = await database.get("SELECT * FROM puntos WHERE id = ?", [pid]);
      if (point) loaded.push(point);
    }
    return loaded;
  }

  async function listRoutes(request, response, user, url) {
    if (user.rol !== "administrador" &&
        user.rol !== "chofer_operador" &&
        user.rol !== "planta") {
      sendJson(response, 403, { error: ROLE_UNAUTHORIZED });
      return;
    }

    const filters = buildRouteFilters(url, user);
    const routes = await database.all(filters.query, filters.parameters);
    const formatted = await Promise.all(routes.map(routeToResponse));

    sendJson(response, 200, {
      rutas: formatted,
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

  async function routeToResponse(route) {
    const points = JSON.parse(route.puntos);
    const orderedNames = JSON.parse(route.orden_ruta);
    const stops = await Promise.all(orderedNames.map((name, index) => buildStop(name, points[index], index)));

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

  async function buildStop(name, ref = {}, index) {
    const livePoint = ref.id
      ? await database.get(`
          SELECT p.latitud, p.longitud, p.sector, p.entidad_id, p.ocupacion_pct, e.nombre AS entidad_nombre
          FROM puntos p
          LEFT JOIN entidades e ON e.id = p.entidad_id
          WHERE p.id = ?
        `, [ref.id])
      : null;

    return {
      secuencia: index + 1,
      tipo: "punto",
      punto_id: ref.id,
      nombre: name,
      sector: livePoint?.sector ?? ref.sector ?? null,
      entidad_id: livePoint?.entidad_id ?? ref.entidad_id ?? null,
      entidad_nombre: livePoint?.entidad_nombre ?? null,
      latitud: livePoint?.latitud ?? ref.latitud ?? null,
      longitud: livePoint?.longitud ?? ref.longitud ?? null,
      ocupacion_pct: livePoint?.ocupacion_pct ?? ref.ocupacion_pct ?? 0,
    };
  }

  async function updateRouteStatus(request, response, user, routeId) {
    const route = await database.get(
      "SELECT * FROM rutas WHERE id = ?",
      [routeId],
    );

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
    await database.run(`
      UPDATE rutas
      SET estado = ?, observacion = ?, updated_at = ?
      WHERE id = ?
    `, [body.estado, body.observacion || null, updatedAt, routeId]);

    await auditAction({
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
    createRoute,
    listRoutes,
    updateRouteStatus,
  };
};
