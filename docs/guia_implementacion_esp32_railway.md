# Guía de Implementación: Telemetría ESP32-S3 en ReciclaVe (Railway + Supabase)

Esta guía paso a paso explica cómo activar, probar y conectar los nodos físicos **ESP32-S3 (JSN-SR04T + HX711)** con la API de **ReciclaVe** desplegada en **Railway** y persistida en **Supabase (PostgreSQL)**.

---

## 1. Resumen de la arquitectura implementada

```text
[ESP32-S3 + JSN-SR04T + HX711]
       │  HTTPS POST /api/v1/telemetria
       │  Header: x-api-key: <DEVICE_API_KEY o token rcv_dev_...>
       ▼
[ReciclaVe Backend en Railway (Node.js 22)]
       │  1) Valida API Key (401) y esquema JSON (422)
       │  2) Inserta fila en lecturas_contenedores (Supabase)
       │  3) Sincroniza puntos.ocupacion_pct si contenedor_id mapea a un punto (ej. CONT-01 -> P-01)
       ▼
[Supabase PostgreSQL]  ◄──  [Panel Web ReciclaVe: Mapa IoT + Monitor en vivo + Exportar CSV]
```

> **Ventaja:** Todo corre dentro del mismo servicio Node.js de ReciclaVe en Railway; no necesitas crear otro backend en FastAPI ni exponer llaves de Supabase a la placa.

---

## 2. Paso 1 · Configurar Railway y Supabase

1. **Asegura el último código en GitHub (`main`):** haz `git commit` y `git push` para que Railway despliegue los cambios (`backend/handlers/telemetry.js`, `backend/schema.postgres.sql`, `index.html`).
2. **Autentica cada nodo con su propio token:**
   - Recomendado: registra el nodo en la aplicación como administrador; el token se muestra una sola vez. No lo compartas ni lo subas a Git.
   - El nodo seed `NOD-SAA-001` ya usa el valor privado de `RECICLAVE_SEED_DEVICE_TOKEN` configurado en Railway. Ese mismo valor se puede usar en su `secrets.h`; no lo pegues en este documento ni en el chat.
   - `DEVICE_API_KEY` es una clave global opcional. No la agregues para las pruebas del nodo: los tokens individuales permiten revocar un dispositivo sin afectar a los demas.
   - No hace falta redeployar Railway al usar un token individual ya registrado.
3. **Verificación de tabla en Supabase:**
   - Al arrancar, `backend/server.js` ejecuta automáticamente `backend/schema.postgres.sql` y crea la tabla `lecturas_contenedores` y su índice `idx_lecturas_contenedor_fecha`.
   - Puedes confirmarlo en Supabase → **Table Editor** → `lecturas_contenedores`.
4. **Alternativa con token individual por nodo (recomendado para producción):**
   - Desde la web de ReciclaVe (como `administrador` → *Configuración y Nodos Wi-Fi*), puedes registrar cada nodo y generar un token `rcv_dev_...` exclusivo. El endpoint `POST /api/v1/telemetria` acepta tanto `DEVICE_API_KEY` como cualquier token individual activo en la cabecera `x-api-key` o `X-Device-Token`.

---

## 3. Paso 2 · Probar el endpoint antes de conectar la placa

Reemplaza `<TU-URL>` por tu dominio de Railway (ej. `https://reciclave.up.railway.app`) y `<TU-API-KEY>` por el valor de `DEVICE_API_KEY`.

### Prueba 1: envío válido (`201 Created`)
```powershell
Invoke-RestMethod -Method Post `
  -Uri "https://<TU-URL>/api/v1/telemetria" `
  -Headers @{ "x-api-key" = "<TU-API-KEY>" } `
  -ContentType "application/json" `
  -Body '{"contenedor_id":"CONT-01","distancia_cm":21.0,"porcentaje_llenado":80,"peso_kg":6.45,"bateria_v":3.85,"alerta_80":true}'
```

Respuesta esperada:
```json
{
  "status": "ok",
  "mensaje": "Lectura almacenada",
  "contenedor_id": "CONT-01",
  "porcentaje_llenado": 80,
  "alerta_activada": true,
  "punto_vinculado": "P-01"
}
```

### Prueba 2: sin clave o clave inválida (`401 Unauthorized`)
Ejecuta la misma petición omitiendo `x-api-key` → debe devolver HTTP `401`.

### Prueba 3: dato fuera de rango (`422 Unprocessable Entity`)
Envía `"porcentaje_llenado": 150` → debe devolver HTTP `422`.

---

## 4. Paso 3 · Configurar el firmware ESP32-S3

### Reglas de seguridad para el firmware
- **Nunca** guardes `ssid`, `password` ni `apiKey` dentro del repositorio Git.
- Almacénalos en **NVS (`Preferences`)** o en un archivo local `secrets.h` ignorado por `.gitignore`.

### Firmware del montaje actual (Arduino IDE)

El envio HTTPS y la lectura del JSN-SR04T/HX711 estan implementados en `iot/reciclave_node/reciclave_node.ino`. Copia `iot/reciclave_node/secrets.example.h` como `iot/reciclave_node/secrets.h`, completa SSID, clave Wi-Fi y el token del nodo seed, y carga el sketch. `secrets.h` esta excluido de Git.

El sketch usa `X-Device-Token` y valida el certificado HTTPS de Railway. No habilites `setInsecure()`. Pines actuales: JSN-SR04T `TRIG=4`, `ECHO=5`; HX711 `DT=6`, `SCK=7`.

La altura de `105 cm` es provisional: resulta de que 21 cm de distancia representan 80 % de llenado. El JSN-SR04T tiene una distancia minima de medicion cercana a ese umbral; valida varias lecturas con la tapa cerrada y el recipiente real. El HX711 solo reporta cuentas crudas por serial y no envia `peso_kg` hasta calibrarlo. No hay sensor de tapa, temperatura ni bateria en el montaje declarado, por lo que esos valores no se inventan.

### Mapeo automático con los puntos del mapa
Para el token individual seed `NOD-SAA-001`, la API vincula el dispositivo al punto asignado `P-01`. Usa el mismo `nodo_id` en `contenedor_id`. Para otros dispositivos, la API acepta estos formatos:
- `CONT-01` … `CONT-16` (se vincula automáticamente con `P-01` … `P-16`).
- `P-01` … `P-16` (código externo directo del punto).
- Un `nodo_id` registrado en *Configuración y Nodos Wi-Fi* (ej. `NOD-SAA-001`).

---

## 5. Paso 4 · Verificación en la aplicación web y exportación (168 h)

1. Inicia sesión como **Administrador** en `https://<TU-URL>`.
2. En **Mapa Global IoT**, verifica que el punto vinculado (ej. `P-01`) actualizó su porcentaje de llenado y cambió a rojo si llegó a `>= 80%`.
3. En **Configuración y Nodos Wi-Fi** → tarjeta **Telemetría ESP32-S3 en vivo**:
   - Haz clic en **Actualizar** para ver las últimas lecturas (`fecha`, `contenedor_id`, `distancia_cm`, `porcentaje_llenado`, `peso_kg`, `bateria_v`, `alerta_80`).
   - Haz clic en **Exportar CSV** para descargar `telemetria-esp32.csv` como evidencia reproducible de la prueba de 168 horas.

---

## 6. Diagnóstico rápido de errores

| Código HTTP | Causa probable | Acción |
| :--- | :--- | :--- |
| `401` | Falta `X-Device-Token` o el token no pertenece a un dispositivo activo | Verificar que se copio el token individual correcto en `secrets.h`; no agregar una clave global por comodidad |
| `422` | JSON inválido o campo fuera de rango (`distancia_cm` > 400, `porcentaje_llenado` no entero o `alerta_80` no booleano) | Revisar el `Serial.println(payload)` en el ESP32 antes del `POST` |
| `500` | Fallo de conexión Railway ↔ Supabase | Revisar `DATABASE_URL` (usar **Session pooler** IPv4) y los **Deploy Logs** en Railway |
| `-1` / Timeout en ESP32 | Sin señal Wi-Fi, URL sin `https://` o falla TLS | Verificar Wi-Fi/DNS y mantener la validacion del certificado HTTPS habilitada |
