"use strict";

const { DatabaseSync } = require("node:sqlite");
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");

const dataDir = path.join(__dirname, "..", "data");
const dbPath = path.join(dataDir, "reciclave.sqlite");
fs.mkdirSync(dataDir, { recursive: true });
if (fs.existsSync(dbPath)) fs.rmSync(dbPath);

const db = new DatabaseSync(dbPath);
db.exec(fs.readFileSync(path.join(__dirname, "schema.sql"), "utf8"));
db.exec("DELETE FROM movimientos; DELETE FROM canjes; DELETE FROM retiros; DELETE FROM lecturas; DELETE FROM rutas; DELETE FROM auditoria;");

function passwordHash(password) {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, 64).toString("hex");
  return `scrypt$${salt}$${derived}`;
}

const entities = [
  ["11111111-2222-4333-8444-555555555555","Comuna Sector Figueroa","comunal","Figueroa",50000,30000],
  ["21111111-2222-4333-8444-555555555555","Comuna Sector Las Minas","comunal","Las Minas",50000,30000],
  ["31111111-2222-4333-8444-555555555555","Comuna Sector La Morita","comunal","La Morita",50000,30000],
  ["41111111-2222-4333-8444-555555555555","Comuna Sector El Faro","comunal","El Faro",50000,30000],
  ["51111111-2222-4333-8444-555555555555","C.C. Galeria Las Americas","empresarial","Las Minas",50000,30000],
  ["61111111-2222-4333-8444-555555555555","C.C. La Morita","empresarial","La Morita",50000,30000],
  ["71111111-2222-4333-8444-555555555555","C.C. El Faro","empresarial","El Faro",50000,30000],
  ["81111111-2222-4333-8444-555555555555","U.E.N. Filomena Antonia Palma","educativa","Figueroa",50000,30000],
  ["91111111-2222-4333-8444-555555555555","I.U.J. Dr. Federico Rivero Palacios","educativa","Figueroa",50000,30000],
  ["a1111111-2222-4333-8444-555555555555","E.B.D.N. Los Salias","educativa","Las Minas",50000,30000],
  ["b1111111-2222-4333-8444-555555555555","Colegio Mater Dei","educativa","La Morita",50000,30000]
];

const points = [
  ["a1b2c3d4-0001-4000-8000-000000000001","P-01","Consultorio Popular sector 26","11111111-2222-4333-8444-555555555555","Figueroa",10.3831,-66.9455,"referencia_demo","comunal","activo",25],
  ["a1b2c3d4-0002-4000-8000-000000000002","P-02","U.E.N. Filomena Antonia Palma","81111111-2222-4333-8444-555555555555","Figueroa",10.4158,-66.9592,"referencia_demo","educativa","ubicacion_pendiente",62],
  ["a1b2c3d4-0003-4000-8000-000000000003","P-03","I.U.J. Dr. Federico Rivero Palacios","91111111-2222-4333-8444-555555555555","Figueroa",10.41598,-66.95993,"referencia_demo","educativa","activo",48],
  ["a1b2c3d4-0004-4000-8000-000000000004","P-04","Cancha de Figueroa","11111111-2222-4333-8444-555555555555","Figueroa",10.3815,-66.9482,"referencia_demo","comunal","activo",84],
  ["a1b2c3d4-0005-4000-8000-000000000005","P-05","Bulevar de Las Minas","21111111-2222-4333-8444-555555555555","Las Minas",10.3744,-66.9709,"referencia_demo","comunal","ubicacion_pendiente",53],
  ["a1b2c3d4-0006-4000-8000-000000000006","P-06","C.C. Galeria Las Americas","51111111-2222-4333-8444-555555555555","Las Minas",10.37437,-66.97107,"referencia_demo","empresarial","activo",91],
  ["a1b2c3d4-0007-4000-8000-000000000007","P-07","Parque de bolsillo Recta Las Minas","21111111-2222-4333-8444-555555555555","Las Minas",10.3710375,-66.97967188,"referencia_demo","comunal","activo",41],
  ["a1b2c3d4-0008-4000-8000-000000000008","P-08","E.B.D.N. Los Salias","a1111111-2222-4333-8444-555555555555","Las Minas",10.3768,-66.9495,"referencia_demo","educativa","activo",77],
  ["a1b2c3d4-0009-4000-8000-000000000009","P-09","C.C. La Morita","61111111-2222-4333-8444-555555555555","La Morita",10.36909,-66.96088,"referencia_demo","empresarial","activo",82],
  ["a1b2c3d4-0010-4000-8000-000000000010","P-10","Plaza La Morita","31111111-2222-4333-8444-555555555555","La Morita",10.36922,-66.96041,"referencia_demo","comunal","activo",33],
  ["a1b2c3d4-0011-4000-8000-000000000011","P-11","Parque infantil La Morita","31111111-2222-4333-8444-555555555555","La Morita",10.3694,-66.95825,"referencia_demo","comunal","activo",70],
  ["a1b2c3d4-0012-4000-8000-000000000012","P-12","Colegio Mater Dei","b1111111-2222-4333-8444-555555555555","La Morita",10.3702,-66.9582,"referencia_demo","educativa","activo",58],
  ["a1b2c3d4-0013-4000-8000-000000000013","P-13","C.C. El Faro","71111111-2222-4333-8444-555555555555","El Faro",10.3792,-66.9423,"referencia_demo","empresarial","activo",95],
  ["a1b2c3d4-0014-4000-8000-000000000014","P-14","Multicentro Empresarial Aduan","71111111-2222-4333-8444-555555555555","El Faro",10.3795,-66.9420,"referencia_demo","empresarial","activo",61],
  ["a1b2c3d4-0015-4000-8000-000000000015","P-15","Redoma de Rosalito","41111111-2222-4333-8444-555555555555","El Faro",10.37458,-66.95375,"referencia_demo","comunal","activo",38],
  ["a1b2c3d4-0016-4000-8000-000000000016","P-16","Parque Las Charotas","41111111-2222-4333-8444-555555555555","El Faro",10.3805,-66.9412,"referencia_demo","comunal","activo",71]
];

const users = [
  ["8c1f2b3a-4d5e-4f60-9a1b-2c3d4e5f6a70","jefe.figueroa@reciclave.local","Piloto123!","Maria Perez","jefe_comunal","11111111-2222-4333-8444-555555555555"],
  ["9c1f2b3a-4d5e-4f60-9a1b-2c3d4e5f6a71","enlace.empresas@reciclave.local","Piloto123!","Enlace Empresarial","enlace_empresarial","51111111-2222-4333-8444-555555555555"],
  ["ac1f2b3a-4d5e-4f60-9a1b-2c3d4e5f6a72","representante.educativo@reciclave.local","Piloto123!","Representante Educativo","representante_educativo","81111111-2222-4333-8444-555555555555"],
  ["bc1f2b3a-4d5e-4f60-9a1b-2c3d4e5f6a73","admin@reciclave.local","Piloto123!","Administrador","administrador",null],
  ["cc1f2b3a-4d5e-4f60-9a1b-2c3d4e5f6a74","chofer@reciclave.local","Piloto123!","Chofer Operador","chofer_operador",null]
];

const insEntity = db.prepare("INSERT OR IGNORE INTO entidades (id,nombre,tipo,sector_ubicacion,tope_emision_mensual,tope_canje_mensual) VALUES (?,?,?,?,?,?)");
for (const row of entities) insEntity.run(...row);

const insPoint = db.prepare("INSERT OR IGNORE INTO puntos (id,codigo_externo,nombre,entidad_id,sector,latitud,longitud,fuente_coordenada,tipo,estado,ocupacion_pct) VALUES (?,?,?,?,?,?,?,?,?,?,?)");
for (const row of points) insPoint.run(...row);

const insUser = db.prepare("INSERT OR IGNORE INTO usuarios (id,username,password_hash,nombre_visible,rol,entidad_id) VALUES (?,?,?,?,?,?)");
for (const [id,username,password,name,rol,entity] of users) insUser.run(id,username,passwordHash(password),name,rol,entity);

const insRate = db.prepare("INSERT OR IGNORE INTO tasas (id,material,tasa_por_10kg,vigente_desde) VALUES (?,?,?,?)");
const now = new Date().toISOString();
[
  ["tas-al","aluminio",160,now],["tas-pl","plasticos",75,now],["tas-me","metales_ferrosos",30,now],["tas-pa","papel_carton",28,now],["tas-vi","vidrio",10,now]
].forEach(row=>insRate.run(...row));

console.log(`SQLite sembrado en ${dbPath}`);
db.close();
