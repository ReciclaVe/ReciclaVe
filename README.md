# Sistema Inteligente de Gestión y Valorización de Residuos – Gran Caracas

Proyecto postulado a **Innova Ciudad** (ciudades inteligentes) de la plataforma Innova Venezuela. Propone contenedores inteligentes con sensores IoT, una planta que separa y compacta por material, una plataforma de trazabilidad y un sistema de tokens por peso verificado, con inclusión de comunas y recolectores. Zona piloto: San Antonio de los Altos (4 sectores, 16 puntos).

> **Estado:** plataforma web y API REST del piloto implementadas (desplegable en Railway con PostgreSQL en Supabase, y ejecutable en local con SQLite). Aún no hay mediciones físicas del sensor IoT, del pesaje en campo ni de la compactadora; las cifras económicas y de impacto siguen siendo estimaciones del equipo.

## Contenido

| Carpeta | Qué contiene |
| --- | --- |
| `index.html` | Aplicación web del piloto con Login JWT + RBAC (5 roles operativos del piloto, bloqueo informativo para `ciudadano` y `planta`, y Modo Demo Local separado), 16 puntos, mapa y filtros, rutas, pesaje en 3 pasos con evidencias, ledger de movimientos, cola offline, catálogo visual de canjes y gestión de nodos IoT Wi-Fi. |
| `backend/` | API REST en Node.js 22 con adaptador dual (**PostgreSQL en Supabase** vía `DATABASE_URL` o **SQLite** local), autenticación JWT (8 h), credenciales de dispositivo IoT con privilegios mínimos (`X-Device-Token`) y contrato OpenAPI. |
| `docs/` | Archivos de documentación, guías de despliegue (`deploy_railway_supabase.md`, `handoff_deploy_ia.md`), propuestas UI y seguimiento QA. |
| `docs/referencia/` | Markdown de referencia y guías. Esta carpeta concentra la documentación editable estable. |
| `docs/pdf/` | Versiones PDF originales de los documentos del proyecto. |
| `docs/imagenes/` | Esquema del contenedor inteligente y esquema conceptual de la compactadora. |

## Ejecutar y desplegar

- **Despliegue en línea (Railway + Supabase):** ver [docs/deploy_railway_supabase.md](docs/deploy_railway_supabase.md) (usa `Dockerfile`, `railway.json`, `DATABASE_URL` con Session pooler IPv4 y healthcheck en `GET /api/health`).
- **Local con backend:** ejecutar `node backend/server.js` y abrir `http://localhost:3001` (sirve `index.html` y la API en el mismo origen).
- **Modo Demo sin servidor:** desde la pantalla de Login se puede ingresar explícitamente al **Modo Demo Local** con datos simulados en `localStorage`.

## Limitaciones y alcance del piloto

- Los **5 roles operativos del piloto** son `jefe_comunal`, `enlace_empresarial`, `representante_educativo`, `administrador` y `chofer_operador`. Tanto `ciudadano` (lanzamiento completo) como `planta` (fase posterior) permanecen bloqueados en fase piloto.
- En **Modo Demo Local**, los datos se guardan en `localStorage` e IndexedDB del navegador; en modo **HTTP_PILOT** persisten en PostgreSQL (Supabase) o SQLite.
- Siguen pendientes de corrección en campo las ubicaciones de **U.E.N. Filomena Antonia Palma** y **Bulevar de Las Minas**; las demás coordenadas son referencias, no verificaciones de campo.
- El flujo de aprobación de canjes, los topes definitivos por entidad y los convenios con aliados/servicios públicos siguen abiertos.
- El prototipo no usa cédulas, billetera individual ni QR personal; dichas funciones quedan diferidas al lanzamiento completo.

## Backend piloto I2 (PostgreSQL / Supabase y SQLite)

- Inicializar datos: `node backend/seed.js`
- Ejecutar API + Web: `node backend/server.js`
- Ejecutar pruebas: `node --test backend/server.test.js iot/telemetry.test.js`
- API local: `http://localhost:3001` · Healthcheck: `GET /api/health`
- Contrato OpenAPI: `backend/openapi.yaml`
- Persistencia: **PostgreSQL (Supabase)** cuando existe `DATABASE_URL` (`backend/schema.postgres.sql`); **SQLite** embebida en `data/reciclave.sqlite` (`backend/schema.sql`) en desarrollo y pruebas locales.
- Autenticación IoT Wi-Fi: `X-Device-Token` (o `Bearer rcv_dev_...`) con privilegios mínimos restringidos a `POST /api/lecturas` de su nodo/punto asignado.

Credenciales simuladas locales: `chofer@reciclave.local`, `jefe.figueroa@reciclave.local`, `admin@reciclave.local` y otras cuentas usan `Piloto123!`. No reutilizar esta contraseña en despliegues; la siembra de producción exige contraseñas individuales y únicas mediante `RECICLAVE_SEED_PASSWORDS_JSON`.

## I3 — Hardware y validacion de campo

- Especificacion de firmware: `iot/reciclave_node/reciclave_node.ino`
- Pruebas de borde: `iot/telemetry.test.js`
- Protocolo de 7 dias: `iot/field-protocol.md`
- Plantilla de levantamiento: `iot/points-survey.csv`
- BOM referencial: `iot/bom-candidates.csv`
- Ejecutar: `node --test iot/telemetry.test.js`

La compilacion de hardware, la instalacion fisica, las mediciones RF y la verificacion metrologica siguen pendientes de ejecucion de campo.

## I4 — Reglas economicas y alianzas

- Configuracion versionada: `economia/rules.json`
- Tasas vigentes: `economia/tasas.json`
- Catalogos por modalidad: `economia/catalogs.json`
- Tabla maestra de supuestos: `economia/assumptions.csv`

Los convenios, compras, cartas de aval y cotizaciones reales siguen pendientes. Los porcentajes de tope 10–12%, el valor 1 token = USD 0,01 y el 1/10 son reglas de configuracion de piloto, no mediciones realizadas.

## I5 — Documentacion y defensa

- Matriz de defensa: `docs/qa/matriz_defensa.csv`
- Registro UNI-XXX: `docs/qa/exigencias_universidad.csv`
- Archivos historicos PDF: `docs/pdf/README.md`
- Indice documental: `docs/referencia/README.md`

No existen actualmente PDF originales, mediciones fisicas, cotizaciones cerradas ni actas universitarias verificadas en el repositorio.

## Pendientes

- Coordenadas verificadas de los 16 puntos y ubicación de la planta.
- Mediciones del sensor, del pesaje y de la compactadora; fuente de presión del Prototipo B.
- Presupuesto con cotizaciones, cartas de aval y datos del municipio.
- Carreras, tutor e integrantes en la ficha técnica.
- Licencia del repositorio (por definir por el equipo).
