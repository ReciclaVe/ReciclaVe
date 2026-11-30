# Pendientes del prototipo IoT con Wi-Fi

**Actualizado:** 29 de noviembre de 2026  
**Estado:** envio HTTPS y autenticacion por nodo implementados en el firmware; compilacion, carga y validacion fisica pendientes.

## Decisión vigente

- El prototipo usa un ESP32-S3 con Wi-Fi integrado y envía lecturas por HTTPS a `POST /api/v1/telemetria`.
- No se usarán módulo SX1262, LoRaWAN, gateway LoRaWAN ni UPS para gateway.
- Se necesita una red Wi-Fi con cobertura y ruta al backend en el punto de prueba.
- Montaje declarado: ESP32-S3 N16R8, JSN-SR04T (`TRIG=4`, `ECHO=5`) y HX711 (`DT=6`, `SCK=7`). No hay sensores de tapa, temperatura ni voltaje de batería.
- La altura útil de 105 cm se deriva provisionalmente de que 21 cm corresponde al umbral de 80 %; falta medirla físicamente.
- El BOM y los documentos de diseño actuales reflejan esta decisión; las partidas LoRa del presupuesto v2 son referencias anteriores y no están aprobadas para compra.

## Pendientes de implementación

### Nodo y firmware

- [ ] Completar la lectura real del sensor ultrasónico impermeable y validar su instalación.
- [ ] Verificar en campo la lectura del JSN-SR04T y la altura útil del contenedor; el umbral de 21 cm está cerca de la distancia mínima declarada para este sensor.
- [ ] Calibrar el HX711 con tara y una pesa de referencia antes de convertir sus cuentas crudas a kg; no usar la lectura como pesaje oficial.
- [x] Implementar Wi-Fi, HTTPS y envío a `POST /api/v1/telemetria`; falta compilar y validar con la placa real.
- [x] Preparar credenciales locales fuera de Git mediante `iot/reciclave_node/secrets.h`, ignorado por `.gitignore`.
- [ ] Definir hora por NTP/RTC, reintentos, comportamiento sin conexión y sincronización posterior sin duplicar lecturas.
- [ ] Medir voltaje de batería con el circuito real y validar alimentación, carga solar y consumo del nodo.

### API y seguridad

- [x] Implementar autenticación de dispositivo con token individual; usar `X-Device-Token`, no credenciales personales ni una clave global compartida.
- [x] Configurar el endpoint HTTPS público en Railway y validar que peticiones sin token reciban `401`.
- [ ] Validar el mapeo de `nodo_id`, `punto_id`, altura útil, timestamp, distancia, peso, batería, temperatura y estado de tapa con el contrato de la API.
- [ ] Probar errores HTTP, expiración de credenciales, pérdida de Wi-Fi, reintentos y recuperación de lecturas pendientes.

### Verificación de campo

- [ ] Confirmar cobertura Wi-Fi y conectividad de extremo a extremo en el punto autorizado.
- [ ] Ejecutar el protocolo de al menos 168 horas; registrar RSSI, respuestas HTTP, latencia, interrupciones, batería y observaciones.
- [ ] Comparar el nivel con medición manual y verificar el umbral de alerta del 80 %.
- [ ] Verificar el descarte de lecturas con tapa abierta y calibrar el peso contra una báscula de referencia y pesas certificadas.
- [ ] Obtener cotizaciones actualizadas del hardware vigente y confirmar requisitos metrológicos/Sencamer aplicables.

## Criterio para considerar lista la integración

Un nodo de prueba debe enviar lecturas autenticadas al backend por Wi-Fi, recuperarse de cortes sin perder ni duplicar registros, y completar la prueba de campo con evidencia reproducible. El firmware ya implementa el envio basico, pero sigue pendiente de compilacion y validacion fisica; no presentar el prototipo como una integracion IoT operativa hasta completar esas pruebas.

## Referencias

- [README de I3](../../iot/README.md)
- [BOM candidato](../../iot/bom-candidates.csv)
- [Firmware ESP32-S3](../../iot/reciclave_node/reciclave_node.ino)
- [Protocolo de campo](../../iot/field-protocol.md)
- [Contrato OpenAPI](../../backend/openapi.yaml)
- [Arquitectura del sistema](../referencia/Sistema_informatico_v3.md)
- [Presupuesto v2](../referencia/Presupuesto_Proyecto_Reciclaje_v2.md)
