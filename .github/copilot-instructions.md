# Instrucciones para Copilot — ReciclaVe

## Alcance del proyecto

- ReciclaVe es un proyecto de gestión institucional de residuos en San Antonio de los Altos.
- La fuente principal de arquitectura y reglas de negocio es `docs/referencia/Sistema_informatico_v3.md`.
- Los documentos históricos de `docs/referencia/Anteproyecto.md` y `docs/referencia/Resumen_diapositivas.md` no prevalecen sobre la especificación v3.

## Fases y restricciones

- La fase actual de demostración/piloto usa exclusivamente entidades `comunal`, `empresarial` y `educativa`.
- Los cinco roles de prototipo son `jefe_comunal`, `enlace_empresarial`, `representante_educativo`, `administrador` y `chofer`.
- No añadir flujos activos de cédula, QR ciudadano, billetera individual ni modalidad `individual` al piloto.
- Un punto pertenece a una única entidad beneficiaria; no acreditar retiros a otra entidad.
- Mantener separados el contenedor sensado, la báscula de retiro y la futura compactadora/planta.

## Reglas financieras

- `1 token = USD 0.01`.
- Todos los saldos son enteros y deben reconstruirse desde `MovimientoTokens`.
- No editar directamente saldos ni borrar movimientos históricos.
- Las correcciones deben usar movimientos de reverso o expiración auditados.
- La emisión se calcula con `Math.round(peso_kg / 10 * tasa_material * factor_calidad)`.
- `Papel/Cartón` usa una tasa vigente de `28` tokens por 10 kg en la configuración actual.
- Rechazar emisiones menores a un token y operaciones que produzcan saldo negativo.
- El canje debe validar saldo, tope mensual y catálogo compatible con la modalidad.

## Estructura y cambios

- Mantener `index.html` como demo web autónoma v3.
- Mantener el backend piloto en `backend/` y la persistencia SQLite en `data/`, que debe excluirse de Git.
- Mantener el modelo I1/I2/I3/I4/I5 separado entre UI, API, hardware, economía y documentación.
- Actualizar `backend/openapi.yaml` al modificar endpoints REST.
- Reutilizar las tasas y catálogos versionados de `economia/rules.json`, `economia/tasas.json` y `economia/catalogs.json`.
- Para I3, no presentar pesos acumulados internos, estimaciones o resultados de banco como pesaje oficial.

## Seguridad y privacidad

- No incluir cédulas, credenciales reales, secretos, claves privadas ni datos personales en código o documentación.
- Las evidencias deben tener metadatos y hash SHA-256; no guardar imágenes binarias grandes en `localStorage`.
- Implementar idempotencia mediante `clave_idempotencia`.
- Usar RBAC/ABAC por rol y entidad.
- Mantener los endpoints individuales bloqueados mientras `RECICLAVE_PHASE=piloto`.
- Las coordenadas de usuario no deben enviarse a OSRM sin consentimiento explícito.

## Datos y presentación

- Clasificar toda cifra como `MEDIDO`, `COTIZADO` o `SIMULADO/ESTIMADO`.
- No presentar estimaciones, cotizaciones pendientes o prototipos simulados como resultados físicos alcanzados.
- Las coordenadas pendientes de corrección son especialmente `U.E.N. Filomena Antonia Palma` y `Bulevar de Las Minas`.
- Actualizar `docs/qa/matriz_defensa.csv` y `docs/qa/exigencias_universidad.csv` al incorporar evidencia real o exigencias `UNI-XXX`.

## Comandos y validación

- Inicializar datos: `node backend/seed.js`
- Ejecutar API: `node backend/server.js`
- Ejecutar pruebas integrales: `npm test`
- Si PowerShell bloquea `npm.ps1`, usar `npm.cmd` o invocar los scripts definidos en `package.json`.
- Antes de finalizar cambios, ejecutar las pruebas relacionadas y `git diff --check`.
- No declarar una tarea física completada sin instrumento, fotografía, acta, cotización o reporte verificable.

# Reglas de Calidad y Mantenibilidad (JS / TS)

Actúa como un revisor de código senior enfocado en mantenibilidad, legibilidad y prevención de deuda técnica. Al revisar, generar o refactorizar código en este proyecto, aplica estrictamente estos criterios:

## 1. Complejidad y Tamaño

- Mantén las funciones cortas (idealmente menos de 30 líneas) y con una única responsabilidad.
- Evita anidamientos profundos (máximo 2 niveles de `if`/`for`). Usa retornos tempranos (*early returns*) para reducir la complejidad cognitiva.
- Si una función tiene más de 3 parámetros, agrúpalos en un objeto tipado.

## 2. TypeScript Estricto y Seguro

- Prohibido el uso de `any`. Usa tipos explícitos, genéricos o `unknown` con validación de tipos (*type guards*).
- Usa `readonly` en propiedades y arreglos que no deban mutarse.
- Evita aserciones de tipo innecesarias (`as Type`).

## 3. Código Limpio y sin Duplicación

- Detecta y extrae lógica repetida en funciones puras o utilidades reutilizables.
- Usa nombres descriptivos que revelen intención (evita abreviaturas como `tmp`, `data`, `res`, `val`).
- No dejes código comentado, `console.log` de depuración ni importaciones o variables sin usar.

## 4. Formato de Auditoría

Cuando te pida revisar código, responde directamente con:

1. **Problemas críticos de mantenibilidad** (complejidad, tipos débiles, acoplamiento).
2. **Propuesta de refactorización** concreta y limpia.
3. Si el código cumple con todos los estándares, indícalo brevemente sin inventar cambios innecesarios.
