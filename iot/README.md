# I3 — Artefactos de hardware y pesaje

Estos artefactos son especificaciones reproducibles, no certificacion fisica ni ejecucion del piloto.

## Contenido

- `reciclave_node/reciclave_node.ino`: firmware ESP32-S3 para JSN-SR04T y HX711, con envio HTTPS a la API. El peso HX711 se muestra como lectura cruda hasta calibrar la celda.
- `reciclave_node/secrets.example.h`: plantilla local de credenciales; copiar como `secrets.h`, completar y no subir al repositorio.
- `telemetry.js`: logica pure-JS de mediana, compensacion termica, ocupacion y payload canonico.
- `telemetry.test.js`: pruebas unitarias del procesamiento en borde.
- `field-protocol.md`: criterios y bitacora de prueba de 7 dias.
- `bom-candidates.csv`: partidas auditables sin sustituir cotizaciones reales.

## Conectividad del prototipo

El ESP32-S3 usa su Wi-Fi integrado para enviar telemetria directamente a Railway; no se usan SX1262, LoRaWAN ni un gateway dedicado. El firmware se configura con `secrets.h` local, ignorado por Git, y autentica cada nodo con `X-Device-Token`. El certificado raiz de Let's Encrypt esta fijado para validar HTTPS; no se debe reemplazar por `setInsecure()`.

### Configuracion inicial del nodo

- Pines confirmados para el montaje actual: JSN-SR04T `TRIG=4`, `ECHO=5`; HX711 `DT=6`, `SCK=7`.
- `CONTAINER_HEIGHT_CM=105` es provisional: se infiere de la observacion de que 21 cm corresponde al umbral de 80 %. Confirmar la altura util mediante medicion fisica.
- La distancia se filtra con mediana de siete lecturas. El firmware solo acepta muestras desde 20 cm; por ello, el umbral de 21 cm queda muy cerca de la zona minima del JSN-SR04T y requiere validacion de campo.
- El peso no se envia hasta calibrar HX711 con tara y una pesa de referencia. El valor crudo por serial no es un pesaje oficial.
- Este montaje no incluye sensores de tapa, temperatura ni voltaje de bateria; esos campos se omiten, no se simulan.
- El firmware transmite una muestra por minuto. Si falla Wi-Fi o HTTPS, lo informa por serial, pero aun no conserva una cola offline de lecturas.

## Prueba local

```powershell
node --test iot/telemetry.test.js
```
