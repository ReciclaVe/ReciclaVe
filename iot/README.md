# I3 — Artefactos de hardware y pesaje

Estos artefactos son especificaciones reproducibles, no certificacion fisica ni ejecucion del piloto.

## Contenido

- `reciclave_node/reciclave_node.ino`: esqueleto de firmware ESP32-S3 para el prototipo Wi-Fi, sin radio ni gateway LoRa. Antes de energizar, debe completarse con librerias definitivas DS18B20/BME280, HX711, RTC/NTP y el envio HTTP a la API.
- `telemetry.js`: logica pure-JS de mediana, compensacion termica, ocupacion y payload canonico.
- `telemetry.test.js`: pruebas unitarias del procesamiento en borde.
- `field-protocol.md`: criterios y bitacora de prueba de 7 dias.
- `bom-candidates.csv`: partidas auditables sin sustituir cotizaciones reales.

## Conectividad del prototipo

El ESP32-S3 usara su Wi-Fi integrado para enviar telemetria directamente a la API; no se usaran SX1262, LoRaWAN ni un gateway dedicado. Se requiere una red Wi-Fi con ruta al backend. El firmware actual aun no implementa esa transmision: faltan la configuracion segura de red, el transporte HTTP, la autenticacion del dispositivo y las pruebas de entrega. No guardar credenciales Wi-Fi ni secretos de autenticacion en el repositorio.

## Prueba local

```powershell
node --test iot/telemetry.test.js
```
