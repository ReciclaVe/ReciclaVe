# Instrucciones de Despliegue para Agente IA: ReciclaVe en Supabase + Railway

## Objetivo
Desplegar la aplicación web + API REST de **ReciclaVe** en **Railway** conectada a una base de datos **PostgreSQL en Supabase**, obtener el dominio público HTTPS y verificar que `/api/health` y el inicio de sesión funcionen correctamente.

---

## Datos del repositorio
- **Repositorio GitHub:** `https://github.com/ReciclaVe/ReciclaVe`
- **Rama:** `main` *(verificar que el último commit incluya `Dockerfile`, `railway.json`, `backend/db.js` y `backend/schema.postgres.sql` antes de desplegar)*
- **Runtime:** Node.js 22 (definido en `Dockerfile` y `railway.json`)
- **Puerto:** `process.env.PORT` (Railway lo inyecta automáticamente; fallback `3001`)
- **Healthcheck:** `GET /api/health` (debe responder `200` con `{"ok":true,"driver":"postgres","phase":"piloto"}`)
- **Auto-migración y auto-siembra:** Al iniciar con `DATABASE_URL` y `RECICLAVE_AUTO_SEED=true`, `backend/server.js` ejecuta automáticamente `backend/schema.postgres.sql` y siembra los datos iniciales (11 entidades, 16 puntos, 7 usuarios, tasas, nodo Wi-Fi `NOD-SAA-001` y ruta diaria `rut-piloto-001`) si la tabla `usuarios` está vacía.

---

## Paso 1 · Crear base de datos PostgreSQL en Supabase

1. Abrir `https://supabase.com/dashboard` (usar la cuenta autenticada del usuario).
2. Crear un nuevo proyecto:
   - **Name:** `reciclave-piloto`
   - **Database Password:** generar una contraseña segura (sin caracteres especiales que rompan URI como `@`, `#`, `?`, `/` o codificarla en URL) y guardarla para el Paso 2.
   - **Region:** la más cercana disponible (ej. `East US (North Virginia)`).
3. Esperar a que el proyecto termine de aprovisionarse.
4. Abrir **Connect** (botón superior) → pestaña **Connection string** → formato **URI** → seleccionar **Session pooler** (puerto `5432`, obligatorio para compatibilidad IPv4 desde Railway; **no** usar Direct connection IPv6).
5. Copiar la cadena URI y sustituir `[YOUR-PASSWORD]` por la contraseña real:
   ```text
   postgresql://postgres.<project-ref>:<PASSWORD>@aws-0-<region>.pooler.supabase.com:5432/postgres
   ```
6. *(Opcional)* No es necesario pegar SQL manualmente porque el servidor crea las tablas al arrancar, pero si se requiere inicializar antes, el DDL está en `backend/schema.postgres.sql`.

---

## Paso 2 · Crear y configurar el servicio en Railway

1. Abrir `https://railway.app/dashboard` (usar la cuenta autenticada del usuario).
2. Hacer clic en **New Project** → **Deploy from GitHub repo** → seleccionar `ReciclaVe/ReciclaVe` (rama `main`).
3. Railway leerá automáticamente `railway.json` y construirá con `Dockerfile`.
4. Ir a la pestaña **Variables** del servicio y definir exactamente estas variables:

| Variable | Valor |
| :--- | :--- |
| `DATABASE_URL` | Cadena **Session pooler** de Supabase del Paso 1 |
| `RECICLAVE_JWT_SECRET` | Generar un secreto aleatorio seguro de al menos 32 caracteres hexadecimales |
| `RECICLAVE_SEED_DEVICE_TOKEN` | Token aleatorio de al menos 32 caracteres para el nodo IoT |
| `RECICLAVE_SEED_PASSWORDS_JSON` | JSON con contraseña única de al menos 16 caracteres por usuario seed |
| `RECICLAVE_PHASE` | `piloto` |
| `RECICLAVE_AUTO_SEED` | `true` |

5. Configurar `RECICLAVE_SEED_PASSWORDS_JSON` con contraseñas aleatorias, distintas y privadas para las siete cuentas listadas al final. Configurar todas estas variables antes del primer arranque: una base ya sembrada no cambia automáticamente sus contraseñas ni el token IoT.
6. Guardar variables y esperar a que finalice el build y el deploy (revisar en **Deploy Logs** que aparezca: `PostgreSQL (Supabase) sembrado correctamente` y `ReciclaVe I2 escuchando en http://0.0.0.0:<PORT> (piloto · postgres)`).
7. Ir a **Settings** → **Networking** → **Generate Domain** para obtener la URL pública HTTPS (`https://<dominio>.up.railway.app`).

---

## Paso 3 · Verificación obligatoria post-despliegue

1. Consultar `GET https://<dominio>.up.railway.app/api/health` y confirmar respuesta `200`:
   ```json
   { "ok": true, "driver": "postgres", "phase": "piloto" }
   ```
2. Abrir `https://<dominio>.up.railway.app` en el navegador y confirmar:
   - Carga la pantalla de **Login** de ReciclaVe.
   - Iniciar sesión con `admin@reciclave.local` y su contraseña privada muestra el **Mapa Global IoT** con los 16 puntos y nombres reales de entidades.
   - Iniciar sesión con `jefe.figueroa@reciclave.local` y su contraseña privada muestra el **Resumen Institucional** con entidad bloqueada (*Comuna Sector Figueroa*).
   - Iniciar sesión con `chofer@reciclave.local` y su contraseña privada muestra **Mi Ruta del Día** (`rut-piloto-001`) y el flujo de **Pesaje en 3 pasos**.
   - Intentar iniciar sesión con `ciudadano@reciclave.local` y su contraseña privada muestra el aviso de rol diferido en fase piloto.

---

## Entregable esperado al usuario
Devolver al usuario:
1. La **URL pública HTTPS** de Railway lista para compartir con su equipo.
2. Confirmación de que `/api/health` reporta `"driver": "postgres"`.
3. Confirmación de que el login y los datos sembrados en Supabase funcionan.
4. **No** exponer en mensajes públicos contraseñas, `DATABASE_URL`, `RECICLAVE_JWT_SECRET` ni `RECICLAVE_SEED_DEVICE_TOKEN`.
