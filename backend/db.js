"use strict";

const fs = require("node:fs");
const path = require("node:path");
const { AsyncLocalStorage } = require("node:async_hooks");

const txStorage = new AsyncLocalStorage();

function convertPlaceholders(sql) {
  let index = 0;
  return sql.replace(/\?/g, () => `$${++index}`);
}

function shouldUseSsl(connectionString) {
  if (process.env.PGSSLMODE === "disable") {
    return false;
  }
  const isLocal = /@(localhost|127\.0\.0\.1)[:/]/i.test(connectionString);
  return isLocal ? false : { rejectUnauthorized: false };
}

function createPostgresAdapter(connectionString) {
  const { Pool } = require("pg");
  const pool = new Pool({
    connectionString,
    ssl: shouldUseSsl(connectionString),
    max: Number(process.env.PG_POOL_MAX || 10),
  });

  function activeExecutor() {
    return txStorage.getStore() || pool;
  }

  async function query(sql, params = []) {
    return activeExecutor().query(convertPlaceholders(sql), params);
  }

  async function get(sql, params = []) {
    const result = await query(sql, params);
    return result.rows[0];
  }

  async function all(sql, params = []) {
    const result = await query(sql, params);
    return result.rows;
  }

  async function run(sql, params = []) {
    const result = await query(sql, params);
    return { changes: result.rowCount };
  }

  async function exec(sql) {
    await activeExecutor().query(sql);
  }

  async function transaction(operation) {
    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      const result = await txStorage.run(client, operation);
      await client.query("COMMIT");
      return result;
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    } finally {
      client.release();
    }
  }

  async function ensureSchema() {
    const schemaPath = path.join(__dirname, "schema.postgres.sql");
    await exec(fs.readFileSync(schemaPath, "utf8"));
  }

  async function close() {
    await pool.end();
  }

  function isUniqueError(error) {
    return error?.code === "23505" || String(error).includes("UNIQUE");
  }

  return {
    driver: "postgres",
    get,
    all,
    run,
    exec,
    transaction,
    ensureSchema,
    close,
    isUniqueError,
  };
}

function createSqliteAdapter(dbPath) {
  const { DatabaseSync } = require("node:sqlite");
  fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  const sqlite = new DatabaseSync(dbPath);
  sqlite.exec("PRAGMA foreign_keys = ON;");

  async function get(sql, params = []) {
    return sqlite.prepare(sql).get(...params);
  }

  async function all(sql, params = []) {
    return sqlite.prepare(sql).all(...params);
  }

  async function run(sql, params = []) {
    return sqlite.prepare(sql).run(...params);
  }

  async function exec(sql) {
    sqlite.exec(sql);
  }

  async function transaction(operation) {
    sqlite.exec("BEGIN IMMEDIATE");
    try {
      const result = await operation();
      sqlite.exec("COMMIT");
      return result;
    } catch (error) {
      sqlite.exec("ROLLBACK");
      throw error;
    }
  }

  async function ensureSchema() {
    const schemaPath = path.join(__dirname, "schema.sql");
    sqlite.exec(fs.readFileSync(schemaPath, "utf8"));
  }

  async function close() {
    sqlite.close();
  }

  function isUniqueError(error) {
    return String(error).includes("UNIQUE");
  }

  return {
    driver: "sqlite",
    dbPath,
    get,
    all,
    run,
    exec,
    transaction,
    ensureSchema,
    close,
    isUniqueError,
  };
}

function createDatabase(options = {}) {
  const connectionString = options.databaseUrl || process.env.DATABASE_URL;
  if (connectionString) {
    return createPostgresAdapter(connectionString);
  }

  const defaultPath = path.join(__dirname, "..", "data", "reciclave.sqlite");
  const dbPath = options.dbPath || process.env.RECICLAVE_DB_PATH || defaultPath;
  return createSqliteAdapter(dbPath);
}

module.exports = {
  createDatabase,
};
