"use strict";

module.exports = function createLedgerService(context) {
  const { database, timestampNow } = context;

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

  return {
    monthUsage,
    balance,
    applyMovementToBalance,
    auditAction,
    runTransaction,
    insertMovement,
  };
};
