# Plan de Incorporación: Telemetría Wi-Fi ESP32-S3 y Prueba de 168 Horas

**Fecha:** 29 de noviembre de 2026  
**Relacionado con:** [pendientes_prototipo_wifi.md](./pendientes_prototipo_wifi.md) · [01_Arquitectura_Login_y_Roles.md](../propuesta-ui/01_Arquitectura_Login_y_Roles.md)

---

## 1. Qué ya quedó listo (Módulo 1)

- Tabla `dispositivos_iot` en `backend/schema.sql` (`conectividad = 'wifi_http'`, `token_hash` SHA-256, `estado`, `ultimo_contacto`).
- Autenticación de dispositivo con privilegios mínimos (`X-Device-Token` o `Authorization: Bearer rcv_dev_...`) en `backend/handlers/auth.js`, restringida solo a `POST /api/lecturas` para su propio `nodo_id` y `punto_id`.
- Gestión de nodos Wi-Fi (alta con token de única visualización y revocación) en `backend/handlers/devices.js` y en la vista *Configuración y Nodos Wi-Fi* de `index.html`.
- Validación de `POST /api/lecturas`, idempotencia por `UNIQUE(nodo_id, timestamp)` y descarte de alertas/actualización de nivel cuando `tapa_abierta` está activa.

---

## 2. Espacios por incorporar (siguiente iteración)

### 2.1 Base de datos y contrato de ingesta (`rssi_dbm`)
- **Archivo:** `backend/schema.sql` y `backend/handlers/readings.js`
- Agregar columna opcional `rssi_dbm INTEGER` en la tabla `lecturas` para registrar la intensidad de señal Wi-Fi en campo (rango típico `-100` a `0` dBm).
- Aceptar `rssi_dbm` (opcional) en `POST /api/lecturas`, validando que si viene presente sea un número finito entre `-120` y `0`.
- Exponer `rssi_dbm` dentro de `ultima_lectura` en `GET /api/puntos` (`backend/handlers/points.js`).
- Actualizar `backend/openapi.yaml` con `rssi_dbm` y el endpoint histórico.

### 2.2 Endpoint de historial de telemetría y exportación (prueba 168 h)
- **Archivo:** `backend/handlers/readings.js` y `backend/server.js`
- Crear `GET /api/puntos/:id/lecturas`:
  - **Roles permitidos:** `administrador`, `chofer_operador`, `planta` y titulares institucionales (solo si el punto pertenece a su `entidad_id`). Bloqueado para `dispositivo_iot`.
  - **Filtros query:** `desde` (ISO-8601), `hasta` (ISO-8601), `limit` (default `100`, máx. `1000`), `formato` (`json` | `csv`).
  - **Respuesta:** lista cronológica con `timestamp`, `nodo_id`, `distancia_cm`, `ocupacion_pct`, `peso_acumulado_kg`, `bateria_v`, `temperatura_c`, `rssi_dbm`, `tapa_abierta`, `alerta_80_activa`.
  - **Resumen agregado (opcional en JSON):** cantidad de lecturas, mínimo/promedio de `rssi_dbm`, mínimo de `bateria_v`, cantidad de lecturas con tapa abierta y alertas ≥80%.

### 2.3 Panel detallado de telemetría en la UI
- **Archivo:** `index.html` (integrable junto con Módulo 2 / Sistema de Diseño)
- Al hacer clic en un punto en *Mapa IoT* o en la tabla *Niveles y entidades*, mostrar un panel o modal con:
  - Nivel de llenado (`%`) + barra de estado (`<60%`, `60–79%`, `>=80%`).
  - Peso acumulado (`kg`), temperatura (`°C`), voltaje de batería (`V`), señal Wi-Fi (`rssi_dbm`) y estado de tapa (`Cerrada` / `Abierta`).
  - Últimas lecturas del punto y botón **"Exportar CSV (168 h)"** para respaldar la evidencia de campo.
- Indicador visual de salud del nodo en *Configuración y Nodos Wi-Fi* (ej. *En línea* si `ultimo_contacto` < 15 min, *Sin reporte reciente* si supera el umbral).

### 2.4 Firmware ESP32-S3 (`iot/reciclave_node/reciclave_node.ino`)
- Conectar `WiFi.h` + `HTTPClient.h` (y `WiFiClientSecure.h` cuando haya HTTPS en campo).
- Leer `wifi_ssid`, `wifi_pass`, `api_url`, `nodo_id`, `punto_id` y `device_token` desde NVS (`Preferences`), **nunca** quemados en el `.ino` ni en el repositorio.
- Enviar `POST /api/lecturas` con cabecera `X-Device-Token: <token>` incluyendo `rssi_dbm: WiFi.RSSI()`.
- Sincronizar reloj por NTP (`configTime`) para emitir `timestamp` ISO-8601 real.
- Integrar sensores reales (`DS18B20`/`BME280`, interruptor IP67 de tapa, HX711 + celda 10 kg, divisor resistivo de batería).
- Implementar cola circular en memoria/NVS para reintentar lecturas fallidas sin perder ni duplicar registros (apoyándose en `UNIQUE(nodo_id, timestamp)` del backend).

---

## 3. Criterios de verificación al implementar

- [ ] `POST /api/lecturas` acepta y persiste `rssi_dbm` (y sigue funcionando si se omite).
- [ ] `GET /api/puntos/:id/lecturas` respeta RBAC (titulares solo ven sus puntos; dispositivos reciben `403`) y exporta CSV limpio.
- [ ] Prueba automatizada en `backend/server.test.js` cubriendo `rssi_dbm`, historial paginado y exportación CSV.
- [ ] En la UI se visualizan todos los parámetros del sensor por punto y se puede descargar el historial CSV.
- [ ] El nodo ESP32-S3 autenticado con `X-Device-Token` completa el protocolo de 168 horas con trazabilidad reproducible.
