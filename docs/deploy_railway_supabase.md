# Guía de Despliegue: Railway + Supabase (PostgreSQL)

Esta guía explica cómo publicar **ReciclaVe** en línea usando **Supabase** para la base de datos PostgreSQL y **Railway** para la aplicación web + API REST (con HTTPS automático).

---

## Paso 1 · Crear la base de datos en Supabase

1. Inicia sesión en [Supabase](https://supabase.com) con la cuenta que vas a usar y haz clic en **New project**.
2. Elige un nombre (ej. `reciclave-piloto`), define una **Database Password** segura (guárdala) y selecciona la región más cercana (ej. `East US`).
3. Una vez creado el proyecto, ve a **Connect** (botón superior) → pestaña **Connection string** → **URI** → selecciona **Session pooler** (puerto `5432`, compatible con IPv4 en Railway).
4. Copia la URL y reemplaza `[YOUR-PASSWORD]` por la contraseña que creaste:
   ```text
   postgresql://postgres.<project-ref>:<TU-PASSWORD>@aws-0-us-east-1.pooler.supabase.com:5432/postgres
   ```

> **Nota:** No necesitas ejecutar SQL manualmente. Al arrancar por primera vez en Railway, el servidor ejecuta automáticamente `backend/schema.postgres.sql` y siembra los 16 puntos, las 11 entidades, los usuarios de prueba, las tasas y la ruta diaria. *(Si prefieres crear las tablas antes manualmente, puedes pegar `backend/schema.postgres.sql` en el SQL Editor de Supabase.)*
>
> Antes del primer arranque, configura las contraseñas seed individuales. En producción no se aceptan las credenciales locales de demostración.

---

## Paso 2 · Subir los cambios a GitHub

Asegúrate de hacer commit y push de tu rama en GitHub (nunca incluyas un archivo `.env` real).

---

## Paso 3 · Desplegar en Railway

1. Inicia sesión en [Railway](https://railway.app) con tu cuenta.
2. Haz clic en **New Project** → **Deploy from GitHub repo** y selecciona el repositorio **ReciclaVe**.
3. Railway detectará automáticamente `railway.json` y `Dockerfile` (Node 22).
4. Ve a la pestaña **Variables** del servicio y agrega:

| Variable | Valor recomendado |
| :--- | :--- |
| `DATABASE_URL` | La URL **Session pooler** de Supabase del Paso 1 |
| `RECICLAVE_JWT_SECRET` | Una cadena aleatoria larga (ej. 32+ caracteres) |
| `RECICLAVE_SEED_DEVICE_TOKEN` | Token aleatorio de al menos 32 caracteres para el nodo IoT |
| `RECICLAVE_SEED_PASSWORDS_JSON` | JSON con una contraseña aleatoria distinta (16+ caracteres) para cada cuenta seed |
| `RECICLAVE_PHASE` | `piloto` |
| `RECICLAVE_AUTO_SEED` | `true` |

El JSON de contraseñas debe incluir exactamente las siete cuentas listadas abajo, usando los correos como claves. Guárdalo como variable secreta y configúralo **antes del primer arranque**; las contraseñas no se actualizan automáticamente si la base ya está sembrada.

5. Ve a la pestaña **Settings** → **Networking** → **Generate Domain** para obtener tu enlace público HTTPS (`https://<tu-proyecto>.up.railway.app`).

---

## Paso 4 · Verificar que está en línea

1. Abre `https://<tu-proyecto>.up.railway.app/api/health` — debe responder:
   ```json
   { "ok": true, "driver": "postgres", "phase": "piloto" }
   ```
2. Abre `https://<tu-proyecto>.up.railway.app` y comparte el enlace con tus compañeros.

### Cuentas sembradas

Cada cuenta requiere su propia contraseña privada en `RECICLAVE_SEED_PASSWORDS_JSON`; no uses la contraseña local `Piloto123!`.

- **Administrador:** `admin@reciclave.local`
- **Jefe comunal:** `jefe.figueroa@reciclave.local`
- **Enlace empresarial:** `enlace.empresas@reciclave.local`
- **Representante educativo:** `representante.educativo@reciclave.local`
- **Chofer / Operador:** `chofer@reciclave.local`
- **Planta:** `planta@reciclave.local`
- **Ciudadano (bloqueado en piloto):** `ciudadano@reciclave.local`
