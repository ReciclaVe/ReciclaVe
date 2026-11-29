# Registro de auditoría — limpieza lisa del backend

- **Fecha:** 2026-11-29
- **Instancia:** I2
- **Archivo principal:** `backend/server.js`
- **Alcance:** Primer pase de mantenibilidad sin cambios en contratos HTTP.

## Cambios

- Separadas las responsabilidades de autenticación, estado, retiros, canjes, rutas, lecturas y reversos.
- Sustituidos handlers densos por funciones con retornos tempranos.
- Extraídas funciones puras o utilidades para saldo, validación, movimientos y transacciones.
- Reemplazado el despachador monolítico por una tabla declarativa de rutas autenticadas.
- Eliminadas duplicaciones detectadas por SonarJS en `backend/server.js`.

## Validación

- `node --check backend/server.js`: aprobado.
- `npx eslint backend/server.js`: aprobado sin errores ni advertencias.
- `npm test`: 11 pruebas aprobadas.
- `git diff --check`: aprobado.

## Evidencia conservada

- Contratos REST existentes sin cambios.
- Pruebas I2/I3/I4/I5 ejecutadas contra el estado refactorizado.
- No se realizaron mediciones físicas, cotizaciones reales ni cambios de alcance documental.

## Seguimiento — segundo pase de modularización

- Extraída la lógica de autenticación, ledger y dominios de la API a `backend/handlers/`.
- `backend/server.js` conserva el arranque, la composición de dependencias y el enrutamiento HTTP.
- Contratos HTTP y comportamiento existentes preservados.

### Validación del segundo pase

- `npm test`: 11 pruebas aprobadas y verificación documental aprobada.
- `npx eslint backend/server.js backend/handlers/*.js`: aprobado sin errores ni advertencias.
- `npx knip --no-exit-code`: aprobado.
- `git diff --check`: aprobado.
