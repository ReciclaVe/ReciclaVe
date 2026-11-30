"use strict";

const fs = require("node:fs");
const crypto = require("node:crypto");
const { createDatabase } = require("./db");

function passwordHash(password) {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, 64).toString("hex");
  return `scrypt$${salt}$${derived}`;
}

const entities = [
  ["11111111-2222-4333-8444-555555555555", "Comuna Sector Figueroa", "comunal", "Figueroa", 50000, 30000],
  ["21111111-2222-4333-8444-555555555555", "Comuna Sector Las Minas", "comunal", "Las Minas", 50000, 30000],
  ["31111111-2222-4333-8444-555555555555", "Comuna Sector La Morita", "comunal", "La Morita", 50000, 30000],
  ["41111111-2222-4333-8444-555555555555", "Comuna Sector El Faro", "comunal", "El Faro", 50000, 30000],
  ["51111111-2222-4333-8444-555555555555", "C.C. Galeria Las Americas", "empresarial", "Las Minas", 50000, 30000],
  ["61111111-2222-4333-8444-555555555555", "C.C. La Morita", "empresarial", "La Morita", 50000, 30000],
  ["71111111-2222-4333-8444-555555555555", "C.C. El Faro", "empresarial", "El Faro", 50000, 30000],
  ["81111111-2222-4333-8444-555555555555", "U.E.N. Filomena Antonia Palma", "educativa", "Figueroa", 50000, 30000],
  ["91111111-2222-4333-8444-555555555555", "I.U.J. Dr. Federico Rivero Palacios", "educativa", "Figueroa", 50000, 30000],
  ["a1111111-2222-4333-8444-555555555555", "E.B.D.N. Los Salias", "educativa", "Las Minas", 50000, 30000],
  ["b1111111-2222-4333-8444-555555555555", "Colegio Mater Dei", "educativa", "La Morita", 50000, 30000],
];

const points = [
  ["a1b2c3d4-0001-4000-8000-000000000001", "P-01", "Consultorio Popular sector 26", "11111111-2222-4333-8444-555555555555", "Figueroa", 10.3831, -66.9455, "referencia_demo", "comunal", "activo", 25],
  ["a1b2c3d4-0002-4000-8000-000000000002", "P-02", "U.E.N. Filomena Antonia Palma", "81111111-2222-4333-8444-555555555555", "Figueroa", 10.4158, -66.9592, "referencia_demo", "educativa", "ubicacion_pendiente", 62],
  ["a1b2c3d4-0003-4000-8000-000000000003", "P-03", "I.U.J. Dr. Federico Rivero Palacios", "91111111-2222-4333-8444-555555555555", "Figueroa", 10.41598, -66.95993, "referencia_demo", "educativa", "activo", 48],
  ["a1b2c3d4-0004-4000-8000-000000000004", "P-04", "Cancha de Figueroa", "11111111-2222-4333-8444-555555555555", "Figueroa", 10.3815, -66.9482, "referencia_demo", "comunal", "activo", 84],
  ["a1b2c3d4-0005-4000-8000-000000000005", "P-05", "Bulevar de Las Minas", "21111111-2222-4333-8444-555555555555", "Las Minas", 10.3744, -66.9709, "referencia_demo", "comunal", "ubicacion_pendiente", 53],
  ["a1b2c3d4-0006-4000-8000-000000000006", "P-06", "C.C. Galeria Las Americas", "51111111-2222-4333-8444-555555555555", "Las Minas", 10.37437, -66.97107, "referencia_demo", "empresarial", "activo", 91],
  ["a1b2c3d4-0007-4000-8000-000000000007", "P-07", "Parque de bolsillo Recta Las Minas", "21111111-2222-4333-8444-555555555555", "Las Minas", 10.3710375, -66.97967188, "referencia_demo", "comunal", "activo", 41],
  ["a1b2c3d4-0008-4000-8000-000000000008", "P-08", "E.B.D.N. Los Salias", "a1111111-2222-4333-8444-555555555555", "Las Minas", 10.3768, -66.9495, "referencia_demo", "educativa", "activo", 77],
  ["a1b2c3d4-0009-4000-8000-000000000009", "P-09", "C.C. La Morita", "61111111-2222-4333-8444-555555555555", "La Morita", 10.36909, -66.96088, "referencia_demo", "empresarial", "activo", 82],
  ["a1b2c3d4-0010-4000-8000-000000000010", "P-10", "Plaza La Morita", "31111111-2222-4333-8444-555555555555", "La Morita", 10.36922, -66.96041, "referencia_demo", "comunal", "activo", 33],
  ["a1b2c3d4-0011-4000-8000-000000000011", "P-11", "Parque infantil La Morita", "31111111-2222-4333-8444-555555555555", "La Morita", 10.3694, -66.95825, "referencia_demo", "comunal", "activo", 70],
  ["a1b2c3d4-0012-4000-8000-000000000012", "P-12", "Colegio Mater Dei", "b1111111-2222-4333-8444-555555555555", "La Morita", 10.3702, -66.9582, "referencia_demo", "educativa", "activo", 58],
  ["a1b2c3d4-0013-4000-8000-000000000013", "P-13", "C.C. El Faro", "71111111-2222-4333-8444-555555555555", "El Faro", 10.3792, -66.9423, "referencia_demo", "empresarial", "activo", 95],
  ["a1b2c3d4-0014-4000-8000-000000000014", "P-14", "Multicentro Empresarial Aduan", "71111111-2222-4333-8444-555555555555", "El Faro", 10.3795, -66.942, "referencia_demo", "empresarial", "activo", 61],
  ["a1b2c3d4-0015-4000-8000-000000000015", "P-15", "Redoma de Rosalito", "41111111-2222-4333-8444-555555555555", "El Faro", 10.37458, -66.95375, "referencia_demo", "comunal", "activo", 38],
  ["a1b2c3d4-0016-4000-8000-000000000016", "P-16", "Parque Las Charotas", "41111111-2222-4333-8444-555555555555", "El Faro", 10.3805, -66.9412, "referencia_demo", "comunal", "activo", 71],
];

const users = [
  ["8c1f2b3a-4d5e-4f60-9a1b-2c3d4e5f6a70", "jefe.figueroa@reciclave.local", "Piloto123!", "Maria Perez", "jefe_comunal", "11111111-2222-4333-8444-555555555555"],
  ["9c1f2b3a-4d5e-4f60-9a1b-2c3d4e5f6a71", "enlace.empresas@reciclave.local", "Piloto123!", "Enlace Empresarial", "enlace_empresarial", "51111111-2222-4333-8444-555555555555"],
  ["ac1f2b3a-4d5e-4f60-9a1b-2c3d4e5f6a72", "representante.educativo@reciclave.local", "Piloto123!", "Representante Educativo", "representante_educativo", "81111111-2222-4333-8444-555555555555"],
  ["bc1f2b3a-4d5e-4f60-9a1b-2c3d4e5f6a73", "admin@reciclave.local", "Piloto123!", "Administrador", "administrador", null],
  ["cc1f2b3a-4d5e-4f60-9a1b-2c3d4e5f6a74", "chofer@reciclave.local", "Piloto123!", "Chofer Operador", "chofer_operador", null],
  ["dc1f2b3a-4d5e-4f60-9a1b-2c3d4e5f6a75", "planta@reciclave.local", "Piloto123!", "Operador de Planta", "planta", null],
  ["ec1f2b3a-4d5e-4f60-9a1b-2c3d4e5f6a76", "ciudadano@reciclave.local", "Piloto123!", "Ciudadano Piloto", "ciudadano", null],
];

function validateProductionSeedPasswords(rawPasswords) {
  if (!rawPasswords) {
    throw new Error("RECICLAVE_SEED_PASSWORDS_JSON is required for production seeding");
  }

  let passwords;
  try {
    passwords = JSON.parse(rawPasswords);
  } catch {
    throw new Error("RECICLAVE_SEED_PASSWORDS_JSON must contain a valid JSON object");
  }

  const usernames = users.map((user) => user[1]);
  if (
    !passwords ||
    typeof passwords !== "object" ||
    Array.isArray(passwords) ||
    Object.keys(passwords).length !== usernames.length
  ) {
    throw new Error("RECICLAVE_SEED_PASSWORDS_JSON must define every seed user exactly once");
  }

  const values = [];
  for (const username of usernames) {
    const password = passwords[username];
    if (typeof password !== "string" || password.length < 16 || password.trim() !== password) {
      throw new Error("Each production seed password must be at least 16 characters");
    }
    values.push(password);
  }

  if (new Set(values).size !== values.length) {
    throw new Error("Production seed passwords must be unique for each user");
  }

  return passwords;
}

function validateProductionDeviceToken(token) {
  if (typeof token !== "string" || token.length < 32) {
    throw new Error(
      "RECICLAVE_SEED_DEVICE_TOKEN must be set to at least 32 characters for production seeding",
    );
  }
  return token;
}

async function resetSqliteFileIfNeeded(ownsDb, reset) {
  if (!ownsDb || !reset || process.env.DATABASE_URL) {
    return;
  }

  const temp = createDatabase();
  const targetPath = temp.dbPath;
  await temp.close();
  if (targetPath && fs.existsSync(targetPath)) {
    fs.rmSync(targetPath);
  }
}

async function seedCoreTables(db, productionPasswords = null) {
  for (const row of entities) {
    await db.run(
      "INSERT INTO entidades (id,nombre,tipo,sector_ubicacion,tope_emision_mensual,tope_canje_mensual) VALUES (?,?,?,?,?,?) ON CONFLICT DO NOTHING",
      row,
    );
  }

  for (const row of points) {
    await db.run(
      "INSERT INTO puntos (id,codigo_externo,nombre,entidad_id,sector,latitud,longitud,fuente_coordenada,tipo,estado,ocupacion_pct) VALUES (?,?,?,?,?,?,?,?,?,?,?) ON CONFLICT DO NOTHING",
      row,
    );
  }

  for (const [id, username, password, name, rol, entity] of users) {
    await db.run(
      "INSERT INTO usuarios (id,username,password_hash,nombre_visible,rol,entidad_id) VALUES (?,?,?,?,?,?) ON CONFLICT DO NOTHING",
      [
        id,
        username,
        passwordHash(productionPasswords ? productionPasswords[username] : password),
        name,
        rol,
        entity,
      ],
    );
  }
}

async function seedRatesDeviceAndRoute(db, productionDeviceToken = null) {
  const now = new Date().toISOString();
  const rates = [
    ["tas-al", "aluminio", 160, now],
    ["tas-pl", "plasticos", 75, now],
    ["tas-me", "metales_ferrosos", 30, now],
    ["tas-pa", "papel_carton", 28, now],
    ["tas-vi", "vidrio", 10, now],
  ];
  for (const row of rates) {
    await db.run(
      "INSERT INTO tasas (id,material,tasa_por_10kg,vigente_desde) VALUES (?,?,?,?) ON CONFLICT DO NOTHING",
      row,
    );
  }

  const seedDeviceToken =
    productionDeviceToken ||
    process.env.RECICLAVE_SEED_DEVICE_TOKEN ||
    "rcv_dev_piloto_nod_saa_001_local";
  const seedDeviceHash = crypto.createHash("sha256").update(seedDeviceToken).digest("hex");
  await db.run(
    "INSERT INTO dispositivos_iot (id,nodo_id,punto_id,token_hash,estado,conectividad,creado_en) VALUES (?,?,?,?,?,?,?) ON CONFLICT DO NOTHING",
    ["dev-nod-saa-001", "NOD-SAA-001", "a1b2c3d4-0001-4000-8000-000000000001", seedDeviceHash, "activo", "wifi_http", now],
  );

  const alertPoints = points
    .filter((p) => p[10] >= 80)
    .map((p) => ({
      id: p[0],
      nombre: p[2],
      sector: p[4],
      entidad_id: p[3],
      latitud: p[5],
      longitud: p[6],
      ocupacion_pct: p[10],
    }));
  await db.run(
    "INSERT INTO rutas (id,fecha,puntos,orden_ruta,distancia_estimada_km,chofer_id,estado,updated_at) VALUES (?,?,?,?,?,?,?,?) ON CONFLICT DO NOTHING",
    [
      "rut-piloto-001",
      now.slice(0, 10),
      JSON.stringify(alertPoints),
      JSON.stringify(alertPoints.map((p) => p.nombre)),
      9.4,
      "cc1f2b3a-4d5e-4f60-9a1b-2c3d4e5f6a74",
      "pendiente",
      now,
    ],
  );
}

async function runSeed({ db: existingDb = null, reset = false } = {}) {
  const isProduction = process.env.NODE_ENV === "production";
  const productionPasswords = isProduction
    ? validateProductionSeedPasswords(process.env.RECICLAVE_SEED_PASSWORDS_JSON)
    : null;
  const productionDeviceToken = isProduction
    ? validateProductionDeviceToken(process.env.RECICLAVE_SEED_DEVICE_TOKEN)
    : null;
  const ownsDb = !existingDb;
  await resetSqliteFileIfNeeded(ownsDb, reset);

  const db = existingDb || createDatabase();

  try {
    await db.ensureSchema();

    if (reset) {
      await db.exec(
        "DELETE FROM movimientos; DELETE FROM canjes; DELETE FROM retiros; DELETE FROM lecturas; DELETE FROM rutas; DELETE FROM dispositivos_iot; DELETE FROM auditoria;",
      );
    }

    await seedCoreTables(db, productionPasswords);
    await seedRatesDeviceAndRoute(db, productionDeviceToken);

    console.log(
      db.driver === "postgres"
        ? "PostgreSQL (Supabase) sembrado correctamente"
        : `SQLite sembrado en ${db.dbPath}`,
    );
  } finally {
    if (ownsDb) {
      await db.close();
    }
  }
}

if (require.main === module) {
  runSeed({ reset: process.env.RECICLAVE_SEED_RESET !== "false" }).catch((error) => {
    console.error("Error sembrando base de datos:", error);
    process.exit(1);
  });
}

module.exports = {
  runSeed,
  validateProductionDeviceToken,
  validateProductionSeedPasswords,
};
