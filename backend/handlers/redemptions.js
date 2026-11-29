"use strict";

const crypto = require("node:crypto");

module.exports = function createRedemptionHandlers(context) {
  const { database, sendJson, readJson, mayAccessEntity, balance, monthUsage, createUuid, timestampNow, auditAction, runTransaction, insertMovement, ECONOMIC_CATALOGS, SQL_ENTITY_BY_ID, ENTITY_NOT_FOUND, ROLE_UNAUTHORIZED } = context;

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

  return {
    requestRedemption,
  };
};
