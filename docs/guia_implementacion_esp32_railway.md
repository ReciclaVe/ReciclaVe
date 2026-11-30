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
2. **Agrega `DEVICE_API_KEY` en Railway:**
   - Ve a tu servicio en Railway → **Variables** → **New Variable**:
     - **Nombre:** `DEVICE_API_KEY`
     - **Valor:** una cadena aleatoria segura de al menos 32 caracteres (por ejemplo `esp32_ccs_9f8a7b6c5d4e3f2a1b0c9d8e7f6a5b4c`).
   - Guarda los cambios y espera a que Railway termine el redeploy.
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

### Fragmento de envío HTTPS para ESP32-S3 (Arduino IDE / PlatformIO)
```cpp
#include <WiFi.h>
#include <WiFiClientSecure.h>
#include <HTTPClient.h>
#include <Preferences.h>

Preferences prefs;

bool enviarTelemetria(
  const String& contenedorId,
  float distanciaCm,
  int porcentajeLlenado,
  float pesoKg,
  float bateriaV,
  bool alerta80
) {
  if (WiFi.status() != WL_CONNECTED) return false;

  String serverUrl = prefs.getString("api_url", "");   // https://<tu-proyecto>.up.railway.app/api/v1/telemetria
  String apiKey    = prefs.getString("api_key", "");   // mismo valor que DEVICE_API_KEY en Railway

  WiFiClientSecure client;
  client.setInsecure(); // Para prueba inicial; en despliegue definitivo fijar CA raíz (setCACert)

  HTTPClient http;
  if (!http.begin(client, serverUrl)) return false;

  http.setTimeout(10000);
  http.addHeader("Content-Type", "application/json");
  http.addHeader("x-api-key", apiKey);

  char payload[256];
  snprintf(
    payload,
    sizeof(payload),
    "{\"contenedor_id\":\"%s\",\"distancia_cm\":%.2f,\"porcentaje_llenado\":%d,\"peso_kg\":%.2f,\"bateria_v\":%.2f,\"alerta_80\":%s}",
    contenedorId.c_str(),
    distanciaCm,
    porcentajeLlenado,
    pesoKg,
    bateriaV,
    alerta80 ? "true" : "false"
  );

  int httpCode = http.POST((uint8_t*)payload, strlen(payload));
  Serial.printf("POST /api/v1/telemetria -> HTTP %d\n", httpCode);
  http.end();

  return (httpCode == 200 || httpCode == 201);
}
```

### Mapeo automático con los puntos del mapa
Para que las lecturas actualicen automáticamente el porcentaje en el mapa de ReciclaVe, usa cualquiera de estos formatos en `contenedor_id`:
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
| `401` | Falta `x-api-key` o no coincide con `DEVICE_API_KEY` en Railway | Verificar variable en Railway y valor guardado en NVS del ESP32-S3 |
| `422` | JSON inválido o campo fuera de rango (`distancia_cm` > 400, `porcentaje_llenado` no entero o `alerta_80` no booleano) | Revisar el `Serial.println(payload)` en el ESP32 antes del `POST` |
| `500` | Fallo de conexión Railway ↔ Supabase | Revisar `DATABASE_URL` (usar **Session pooler** IPv4) y los **Deploy Logs** en Railway |
| `-1` / Timeout en ESP32 | Sin señal Wi-Fi o URL sin `https://` | Verificar `WiFi.RSSI()`, DNS y que la URL comience con `https://` |
