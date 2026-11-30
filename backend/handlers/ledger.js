"use strict";

module.exports = function createLedgerService(context) {
  const { database, timestampNow } = context;

  async function monthUsage(entityId) {
    const monthPrefix = new Date().toISOString().slice(0, 7);
    const emissionRow = await database.get(`
      SELECT COALESCE(SUM(cantidad_entera), 0) AS total
      FROM movimientos
      WHERE titular_id = ?
        AND tipo = 'emision'
        AND substr(timestamp, 1, 7) = ?
    `, [entityId, monthPrefix]);
    const redemptionRow = await database.get(`
      SELECT COALESCE(SUM(cantidad_entera), 0) AS total
      FROM movimientos
      WHERE titular_id = ?
        AND tipo = 'canje'
        AND substr(timestamp, 1, 7) = ?
    `, [entityId, monthPrefix]);

    return {
      emision: Number(emissionRow?.total || 0),
      canje: Number(redemptionRow?.total || 0),
    };
  }

  async function balance(entityId) {
    const movements = await database.all(`
      SELECT tipo, cantidad_entera
      FROM movimientos
      WHERE titular_tipo = 'entidad'
        AND titular_id = ?
      ORDER BY timestamp, id
    `, [entityId]);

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
    const amount = Number(movement.cantidad_entera);
    if (movement.tipo === "emision" || movement.tipo === "reverso_canje") {
      return currentBalance + amount;
    }

    return currentBalance - amount;
  }

  async function auditAction({ actorId, role, action, target, payload }) {
    await database.run(`
      INSERT INTO auditoria(
        actor_id,
        rol,
        accion,
        entidad_objetivo,
        payload_diff,
        timestamp
      )
      VALUES (?, ?, ?, ?, ?, ?)
    `, [
      actorId,
      role,
      action,
      target || null,
      JSON.stringify(payload || {}),
      timestampNow(),
    ]);
  }

  async function runTransaction(operation) {
    return database.transaction(operation);
  }

  async function insertMovement({
    id,
    entityId,
    type,
    amount,
    referenceType,
    referenceId,
    resultingBalance,
    timestamp,
  }) {
    await database.run(`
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
    `, [
      id,
      "entidad",
      entityId,
      type,
      amount,
      referenceType,
      referenceId,
      resultingBalance,
      timestamp,
    ]);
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
