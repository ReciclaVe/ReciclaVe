"use strict";

module.exports = function createPickupHandlers(context) {
  const { database, sendJson, readJson, createUuid, timestampNow, balance, monthUsage, auditAction, runTransaction, insertMovement, SQL_ENTITY_BY_ID, ROLE_UNAUTHORIZED } = context;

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

    const repeatedResult = await findRepeatedPickup(body);
    if (repeatedResult) {
      sendJson(response, repeatedResult.status, repeatedResult.body);
      return;
    }

    const validationError = await validatePickupBody(body);
    if (validationError) {
      sendJson(response, validationError.status, {
        error: validationError.message,
      });
      return;
    }

    const point = await database.get(
      "SELECT * FROM puntos WHERE id = ?",
      [body.punto_id],
    );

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

    const rate = await getRateByMaterial(body.material);
    const tokens = calculatePickupTokens(body, rate);
    if (tokens === null) {
      sendJson(response, 422, {
        error: "tokens_emitidos menor a 1",
      });
      return;
    }

    const entity = await database.get(SQL_ENTITY_BY_ID, [point.entidad_id]);
    const usage = await monthUsage(entity.id);

    if (usage.emision + tokens > entity.tope_emision_mensual) {
      sendJson(response, 409, {
        error: "Tope mensual de emision excedido",
      });
      return;
    }

    const created = await createPickupRecord({ body, point, entity, rate, tokens, user });
    sendJson(response, 201, created);
  }

  function isPickupOperator(user) {
    return user.rol === "chofer_operador" || user.rol === "administrador";
  }

  async function findRepeatedPickup(body) {
    const existing = await database.get(`
      SELECT *
      FROM retiros
      WHERE clave_idempotencia = ?
    `, [body.clave_idempotencia]);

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

    const [movement, rate, currentBalance] = await Promise.all([
      database.get(`
        SELECT id
        FROM movimientos
        WHERE referencia_tipo = 'retiro_pesaje'
          AND referencia_id = ?
      `, [existing.id]),
      getRate(existing.tasa_id),
      balance(existing.titular_id),
    ]);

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
        tasa_tokens_por_10kg: rate.tasa_por_10kg,
        tokens_emitidos: existing.tokens_emitidos,
        saldo_resultante_entidad: currentBalance,
        tope_mensual_aplicado: false,
        seleccionado_auditoria: Boolean(existing.seleccionado_auditoria),
        estado_envio: existing.estado_envio,
        movimiento_id: movement?.id || null,
      },
    };
  }

  async function validatePickupBody(body) {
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

    const rate = await getRateByMaterial(body.material);
    if (!rate) {
      return {
        status: 422,
        message: "Material no habilitado",
      };
    }

    return null;
  }

  async function getRate(rateId) {
    return database.get("SELECT * FROM tasas WHERE id = ?", [rateId]);
  }

  async function getRateByMaterial(material) {
    return database.get("SELECT * FROM tasas WHERE material = ?", [material]);
  }

  function calculatePickupTokens(body, rate) {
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

  async function createPickupRecord({ body, point, entity, rate, tokens, user }) {
    const countRow = await database.get("SELECT COUNT(*) AS total FROM retiros");
    const auditCount = Number(countRow?.total || 0) + 1;
    const selectedForAudit = auditCount % 10 === 0;
    const pickupId = createUuid();
    const movementId = createUuid();
    const currentBalance = (await balance(entity.id)) || 0;
    const resultingBalance = currentBalance + tokens;
    const evidence = { ...body.fotos, payload: body };

    await runTransaction(async () => {
      await database.run(`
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
      `, [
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
        rate.id,
        selectedForAudit ? "en_auditoria" : "acreditado",
        selectedForAudit ? 1 : 0,
        auditCount,
      ]);

      await insertMovement({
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

    await auditAction({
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
      tasa_tokens_por_10kg: rate.tasa_por_10kg,
      tokens_emitidos: tokens,
      saldo_resultante_entidad: resultingBalance,
      tope_mensual_aplicado: false,
      seleccionado_auditoria: selectedForAudit,
      estado_envio: selectedForAudit ? "en_auditoria" : "acreditado",
      movimiento_id: movementId,
    };
  }

  return {
    registerPickup,
  };
};
