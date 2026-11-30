"use strict";

module.exports = function createEconomyHandlers(context) {
  const { database, sendJson, readJson, balance, createUuid, timestampNow, auditAction, runTransaction, insertMovement, ECONOMIC_RULES, ECONOMIC_CATALOGS } = context;

  async function listRates(request, response, user) {
    if (user.is_device) {
      sendJson(response, 403, { error: "Dispositivo IoT no autorizado" });
      return;
    }

    const rates = await database.all(`
      SELECT id, material, tasa_por_10kg, vigente_desde, vigente_hasta
      FROM tasas
      ORDER BY tasa_por_10kg DESC
    `);

    sendJson(response, 200, {
      tasas: rates,
      reglas_resumen: {
        token_usd: ECONOMIC_RULES.token_usd,
        audit_retiro_every: ECONOMIC_RULES.audit?.retiro_every || 10,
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

    const original = await database.get(
      "SELECT * FROM movimientos WHERE id = ?",
      [body.movimiento_id],
    );

    if (!original) {
      sendJson(response, 404, {
        error: "Movimiento original no encontrado",
      });
      return;
    }

    const repeated = await findRepeatedReversal(body.movimiento_id);
    if (repeated) {
      sendJson(response, 200, {
        idempotente_repetido: true,
        movimiento_id: repeated.id,
      });
      return;
    }

    const currentBalance = await balance(original.titular_id);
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

    await runTransaction(async () => {
      await insertMovement({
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

    await auditAction({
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

  async function findRepeatedReversal(movementId) {
    return database.get(`
      SELECT id
      FROM movimientos
      WHERE referencia_tipo = 'reverso'
        AND referencia_id = ?
    `, [movementId]);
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

  return {
    getEconomyConfiguration,
    listRates,
    reversal,
  };
};
