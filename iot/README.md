# I3 — Artefactos de hardware y pesaje

Estos artefactos son especificaciones reproducibles, no certificacion fisica ni ejecucion del piloto.

## Contenido

- `reciclave_node/reciclave_node.ino`: esqueleto de firmware ESP32-S3. Debe completarse con librerias definitivas DS18B20/BME280, HX711, RTC/NTP y LoRaWAN antes de energizar.
- `telemetry.js`: logica pure-JS de mediana, compensacion termica, ocupacion y payload canonico.
- `telemetry.test.js`: pruebas unitarias del procesamiento en borde.
- `field-protocol.md`: criterios y bitacora de prueba de 7 dias.
- `bom-candidates.csv`: partidas auditables sin sustituir cotizaciones reales.

## Prueba local

```powershell
node --test iot/telemetry.test.js
```
