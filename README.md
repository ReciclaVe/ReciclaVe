# Sistema Inteligente de Gestión y Valorización de Residuos – Gran Caracas

Proyecto postulado a **Innova Ciudad** (ciudades inteligentes) de la plataforma Innova Venezuela. Propone contenedores inteligentes con sensores IoT, una planta que separa y compacta por material, una plataforma de trazabilidad y un sistema de tokens por peso verificado, con inclusión de comunas y recolectores. Zona piloto: San Antonio de los Altos (4 sectores, 16 puntos).

> **Estado:** diseño y simulación. No hay mediciones del sensor, del pesaje ni de la compactadora. Las cifras económicas y de impacto son estimaciones del equipo.

## Contenido

| Carpeta | Qué contiene |
| --- | --- |
| `index.html` | Aplicación web v3 en un solo archivo: 5 roles institucionales, 16 puntos, mapa y filtros, rutas, pesaje con evidencias, ledger de movimientos, cola offline y canjes por modalidad. |
| `docs/` | Archivos de documentación, imágenes y originales del proyecto. |
| `docs/referencia/` | Markdown de referencia y guías. Esta carpeta concentra la documentación editable estable. |
| `docs/pdf/` | Versiones PDF originales de los documentos del proyecto. |
| `docs/imagenes/` | Esquema del contenedor inteligente y esquema conceptual de la compactadora. |

## Ver la demo

- **Local:** abre `index.html` en un navegador con conexión a internet (usa Leaflet, mosaicos de mapa y OSRM).
- **GitHub Pages (recomendado para presentar):** en el repositorio, *Settings → Pages → Deploy from a branch → main / (root)*. GitHub mostrará la URL asignada al publicar la carpeta raíz. Con HTTPS, la cámara y la ubicación funcionan con menos restricciones que al abrir el archivo desde el disco.

## Limitaciones de la demo

- Los datos (llenado, saldos, historial) son simulados y se guardan en `localStorage` del navegador; no se comparten entre dispositivos.
- El selector de rol no tiene autenticación; no es apto para uso real.
- Las evidencias se conservan localmente en el navegador mediante IndexedDB y no se suben a un servidor.
- Algunas coordenadas de los puntos son aproximadas o provienen de Plus Codes por confirmar.
- Depende de servicios externos: Leaflet y mosaicos de mapa. OSRM es opcional y la ruta conserva un respaldo de vecino más cercano.
- El prototipo no usa cédulas, billetera individual ni QR personal; dichas funciones quedan diferidas al lanzamiento completo.

## Backend piloto I2

- Inicializar datos: `node backend/seed.js`
- Ejecutar API: `node backend/server.js`
- Ejecutar pruebas: `node --test backend/server.test.js`
- API local: `http://localhost:3001`
- Contrato OpenAPI: `backend/openapi.yaml`
- Persistencia MVP: SQLite embebida en `data/reciclave.sqlite`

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
