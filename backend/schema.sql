PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS entidades (
  id TEXT PRIMARY KEY,
  nombre TEXT NOT NULL,
  tipo TEXT NOT NULL CHECK (tipo IN ('comunal','empresarial','educativa')),
  sector_ubicacion TEXT NOT NULL,
  tope_emision_mensual INTEGER NOT NULL,
  tope_canje_mensual INTEGER NOT NULL,
  estado TEXT NOT NULL DEFAULT 'activa'
);

CREATE TABLE IF NOT EXISTS usuarios (
  id TEXT PRIMARY KEY,
  username TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  nombre_visible TEXT NOT NULL,
  rol TEXT NOT NULL CHECK (rol IN ('jefe_comunal','enlace_empresarial','representante_educativo','administrador','chofer_operador','ciudadano','planta')),
  entidad_id TEXT,
  estado TEXT NOT NULL DEFAULT 'activo',
  qr_subject_id TEXT,
  qr_version INTEGER NOT NULL DEFAULT 1,
  FOREIGN KEY (entidad_id) REFERENCES entidades(id)
);

CREATE TABLE IF NOT EXISTS puntos (
  id TEXT PRIMARY KEY,
  codigo_externo TEXT NOT NULL UNIQUE,
  nombre TEXT NOT NULL,
  entidad_id TEXT NOT NULL,
  sector TEXT NOT NULL,
  latitud REAL,
  longitud REAL,
  fuente_coordenada TEXT NOT NULL,
  tipo TEXT NOT NULL,
  altura_util_cm REAL NOT NULL DEFAULT 100,
  estado TEXT NOT NULL DEFAULT 'activo',
  ocupacion_pct REAL NOT NULL DEFAULT 0,
  FOREIGN KEY (entidad_id) REFERENCES entidades(id)
);

CREATE TABLE IF NOT EXISTS lecturas (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  nodo_id TEXT NOT NULL,
  punto_id TEXT NOT NULL,
  entidad_id TEXT NOT NULL,
  timestamp TEXT NOT NULL,
  distancia_cm REAL NOT NULL,
  ocupacion_pct REAL NOT NULL,
  peso_acumulado_kg REAL NOT NULL,
  bateria_v REAL NOT NULL,
  temperatura_c REAL,
  tapa_abierta INTEGER NOT NULL,
  alerta_80_activa INTEGER NOT NULL,
  UNIQUE(nodo_id,timestamp),
  FOREIGN KEY (punto_id) REFERENCES puntos(id),
  FOREIGN KEY (entidad_id) REFERENCES entidades(id)
);

CREATE TABLE IF NOT EXISTS tasas (
  id TEXT PRIMARY KEY,
  material TEXT NOT NULL UNIQUE,
  tasa_por_10kg REAL NOT NULL,
  vigente_desde TEXT NOT NULL,
  vigente_hasta TEXT,
  CHECK (tasa_por_10kg > 0)
);

CREATE TABLE IF NOT EXISTS retiros (
  id TEXT PRIMARY KEY,
  clave_idempotencia TEXT NOT NULL UNIQUE,
  punto_id TEXT NOT NULL,
  titular_id TEXT NOT NULL,
  timestamp TEXT NOT NULL,
  operador_id TEXT NOT NULL,
  material TEXT NOT NULL,
  peso_neto_kg REAL NOT NULL CHECK (peso_neto_kg >= 0.1 AND peso_neto_kg <= 200),
  calidad REAL NOT NULL CHECK (calidad IN (1.0,0.5)),
  fotos TEXT NOT NULL,
  tokens_emitidos INTEGER NOT NULL CHECK (tokens_emitidos >= 0),
  tasa_id TEXT NOT NULL,
  estado_envio TEXT NOT NULL,
  seleccionado_auditoria INTEGER NOT NULL DEFAULT 0,
  secuencia_global INTEGER,
  FOREIGN KEY (punto_id) REFERENCES puntos(id),
  FOREIGN KEY (titular_id) REFERENCES entidades(id),
  FOREIGN KEY (operador_id) REFERENCES usuarios(id),
  FOREIGN KEY (tasa_id) REFERENCES tasas(id)
);

CREATE TABLE IF NOT EXISTS movimientos (
  id TEXT PRIMARY KEY,
  titular_tipo TEXT NOT NULL DEFAULT 'entidad',
  titular_id TEXT NOT NULL,
  tipo TEXT NOT NULL CHECK (tipo IN ('emision','canje','reverso_emision','reverso_canje','expiracion')),
  cantidad_entera INTEGER NOT NULL CHECK (cantidad_entera > 0),
  referencia_tipo TEXT NOT NULL,
  referencia_id TEXT NOT NULL,
  saldo_resultante INTEGER NOT NULL CHECK (saldo_resultante >= 0),
  timestamp TEXT NOT NULL,
  UNIQUE(referencia_tipo,referencia_id,tipo)
);

CREATE TABLE IF NOT EXISTS canjes (
  id TEXT PRIMARY KEY,
  clave_idempotencia TEXT NOT NULL UNIQUE,
  titular_id TEXT NOT NULL,
  catalogo_item_id TEXT NOT NULL,
  tipo_beneficio_servicio TEXT NOT NULL,
  cantidad INTEGER NOT NULL CHECK (cantidad > 0),
  clave_canje TEXT NOT NULL UNIQUE,
  estado TEXT NOT NULL,
  autorizado_por_id TEXT,
  timestamp TEXT NOT NULL,
  FOREIGN KEY (titular_id) REFERENCES entidades(id)
);

CREATE TABLE IF NOT EXISTS rutas (
  id TEXT PRIMARY KEY,
  fecha TEXT NOT NULL,
  puntos TEXT NOT NULL,
  orden_ruta TEXT NOT NULL,
  distancia_estimada_km REAL NOT NULL DEFAULT 0,
  chofer_id TEXT NOT NULL,
  estado TEXT NOT NULL DEFAULT 'pendiente',
  observacion TEXT,
  updated_at TEXT,
  FOREIGN KEY (chofer_id) REFERENCES usuarios(id)
);

CREATE TABLE IF NOT EXISTS dispositivos_iot (
  id TEXT PRIMARY KEY,
  nodo_id TEXT NOT NULL UNIQUE,
  punto_id TEXT NOT NULL,
  token_hash TEXT NOT NULL,
  estado TEXT NOT NULL DEFAULT 'activo' CHECK (estado IN ('activo','revocado')),
  conectividad TEXT NOT NULL DEFAULT 'wifi_http',
  ultimo_contacto TEXT,
  creado_en TEXT NOT NULL,
  FOREIGN KEY (punto_id) REFERENCES puntos(id)
);

CREATE TABLE IF NOT EXISTS lecturas_contenedores (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  contenedor_id TEXT NOT NULL,
  distancia_cm REAL NOT NULL,
  porcentaje_llenado INTEGER NOT NULL CHECK (porcentaje_llenado >= 0 AND porcentaje_llenado <= 100),
  peso_kg REAL,
  bateria_v REAL,
  alerta_80 INTEGER NOT NULL DEFAULT 0
);

CREATE INDEX IF NOT EXISTS idx_lecturas_contenedor_fecha
ON lecturas_contenedores (contenedor_id, created_at DESC);

CREATE TABLE IF NOT EXISTS auditoria (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  actor_id TEXT,
  rol TEXT,
  accion TEXT NOT NULL,
  entidad_objetivo TEXT,
  payload_diff TEXT,
  timestamp TEXT NOT NULL
);
