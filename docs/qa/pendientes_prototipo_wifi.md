# Pendientes del prototipo IoT con Wi-Fi

**Actualizado:** 29 de noviembre de 2026  
**Estado:** arquitectura de conectividad definida; integración física y de firmware pendiente.

## Decisión vigente

- El prototipo usa un ESP32-S3 con Wi-Fi integrado y envía lecturas directamente a la API.
- No se usarán módulo SX1262, LoRaWAN, gateway LoRaWAN ni UPS para gateway.
- Se necesita una red Wi-Fi con cobertura y ruta al backend en el punto de prueba.
- El BOM y los documentos de diseño actuales reflejan esta decisión; las partidas LoRa del presupuesto v2 son referencias anteriores y no están aprobadas para compra.

## Pendientes de implementación

### Nodo y firmware

- [ ] Completar la lectura real del sensor ultrasónico impermeable y validar su instalación.
- [ ] Integrar y calibrar el sensor de temperatura (`DS18B20` o `BME280`), el interruptor de tapa IP67 y la celda de carga de 10 kg con HX711.
- [ ] Implementar Wi-Fi y envío HTTP a `POST /api/lecturas`; sustituir los valores de ejemplo y la marca de tiempo manual del firmware.
- [ ] Configurar credenciales de red y secretos fuera del código y del repositorio.
- [ ] Definir hora por NTP/RTC, reintentos, comportamiento sin conexión y sincronización posterior sin duplicar lecturas.
- [ ] Medir voltaje de batería con el circuito real y validar alimentación, carga solar y consumo del nodo.

### API y seguridad

- [ ] Definir autenticación de dispositivo con privilegios mínimos. El endpoint actual exige JWT de usuario y solo admite roles administrativos u operativos; no incrustar credenciales personales en el ESP32.
- [ ] Determinar cómo llegará el nodo al backend desde la red de campo y desplegar HTTPS antes de transmitir datos reales fuera de un entorno local controlado.
- [ ] Validar el mapeo de `nodo_id`, `punto_id`, altura útil, timestamp, distancia, peso, batería, temperatura y estado de tapa con el contrato de la API.
- [ ] Probar errores HTTP, expiración de credenciales, pérdida de Wi-Fi, reintentos y recuperación de lecturas pendientes.

### Verificación de campo

- [ ] Confirmar cobertura Wi-Fi y conectividad de extremo a extremo en el punto autorizado.
- [ ] Ejecutar el protocolo de al menos 168 horas; registrar RSSI, respuestas HTTP, latencia, interrupciones, batería y observaciones.
- [ ] Comparar el nivel con medición manual y verificar el umbral de alerta del 80 %.
- [ ] Verificar el descarte de lecturas con tapa abierta y calibrar el peso contra una báscula de referencia y pesas certificadas.
- [ ] Obtener cotizaciones actualizadas del hardware vigente y confirmar requisitos metrológicos/Sencamer aplicables.

## Criterio para considerar lista la integración

Un nodo de prueba debe enviar lecturas autenticadas al backend por Wi-Fi, recuperarse de cortes sin perder ni duplicar registros, y completar la prueba de campo con evidencia reproducible. Hasta entonces, el firmware sigue siendo un esqueleto y no debe presentarse como una integración IoT operativa.

## Referencias

- [README de I3](../../iot/README.md)
- [BOM candidato](../../iot/bom-candidates.csv)
- [Firmware ESP32-S3](../../iot/reciclave_node/reciclave_node.ino)
- [Protocolo de campo](../../iot/field-protocol.md)
- [Contrato OpenAPI](../../backend/openapi.yaml)
- [Arquitectura del sistema](../referencia/Sistema_informatico_v3.md)
- [Presupuesto v2](../referencia/Presupuesto_Proyecto_Reciclaje_v2.md)
