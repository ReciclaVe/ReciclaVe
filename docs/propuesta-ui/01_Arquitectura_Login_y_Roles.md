# 01 · Arquitectura de Login, Sesión y Roles del Sistema

> **Propósito:** Servir como guía técnica y funcional para reemplazar el selector de rol sin autenticación (`#role-select` en `index.html`) por un módulo profesional de inicio de sesión, control de acceso basado en roles (RBAC) y gestión de sesiones compatible con el backend piloto (`backend/handlers/auth.js`).

---

## 1. Diagnóstico del estado actual

| Aspecto | Frontend actual (`index.html`) | Backend actual (`backend/handlers/auth.js` y `schema.sql`) | Brecha a resolver |
| :--- | :--- | :--- | :--- |
| **Autenticación** | Selector `<select id="role-select">` sin contraseña ni token. | `POST /api/auth/login` con hash `scrypt` y emisión de JWT (`HS256`, expiración `28800s` = 8 h). | Conectar pantalla de Login real al endpoint `/api/auth/login` y mantener un "Modo Demo" explícito y separado si se requiere para presentaciones offline. |
| **Roles activos** | 5 roles: `jefe_comunal`, `enlace_empresarial`, `representante_educativo`, `administrador`, `chofer`. | 7 roles en `CHECK`: los 4 institucionales/admin, `chofer_operador`, `planta` y `ciudadano` (bloqueado cuando `SYSTEM_PHASE === "piloto"`). | Unificar nomenclatura (`chofer` → `chofer_operador`), incorporar vista para `planta` y dejar preparado el estado bloqueado/informativo para `ciudadano`. |
| **Alcance de entidad** | El usuario institucional puede cambiar libremente de entidad en `#entity-select`. | `mayAccessEntity()` restringe a `administrador` y `chofer_operador` como globales, y amarra a los demás a su `entidad_id`. | Bloquear el cambio arbitrario de entidad cuando exista sesión real; mostrar solo la entidad asignada al titular. |

---

## 2. Flujo profesional de Login y Sesión

### 2.1 Pantalla de Login (estructura recomendada)

Debe presentarse como vista inicial dedicada (sin mostrar el dashboard detrás) cuando no exista un `access_token` válido:

1. **Columna izquierda (identidad y contexto):**
   - Logotipo de **ReciclaVe** y subtítulo *"Sistema Inteligente de Gestión y Valorización de Residuos"*.
   - Indicador de fase del entorno (`Piloto · Gran Caracas` o `Modo Demo Local`).
   - Breve resumen visual de los 3 pilares: Monitoreo IoT, Trazabilidad de Pesaje y Economía de Tokens.
2. **Columna derecha (formulario de acceso):**
   - Campo **Usuario / Correo institucional** (`username`, ej. `jefe.figueroa@reciclave.local`).
   - Campo **Contraseña** (`password`) con botón de mostrar/ocultar (`aria-label`).
   - Casilla opcional *"Recordar usuario en este equipo"* (solo el `username`, **nunca** la contraseña).
   - Botón primario **"Iniciar sesión"** con estado de carga (`spinner` + deshabilitado mientras consulta).
   - Área de error accesible (`role="alert"`) para mensajes claros:
     - `401`: *"Usuario o contraseña incorrectos."*
     - `403 (suspendido)`: *"Tu cuenta está suspendida. Contacta al administrador."*
     - `403 (ciudadano en piloto)`: *"El acceso para ciudadanos individuales se habilitará en la fase de lanzamiento completo."*
   - **Acceso rápido de demostración (solo si `DEMO_MODE` está activo):** botón secundario discreto *"Entrar en modo demostración (sin servidor)"* que abre un selector de perfil demo claramente etiquetado, evitando mezclar cuentas reales con pruebas locales.

### 2.2 Ciclo de vida del token y seguridad en cliente

```mermaid
flowchart LR
    A["Usuario sin sesión"] --> B["Pantalla de Login"]
    B -->|"POST /api/auth/login"| C{"¿Credenciales válidas?"}
    C -->|"No (401 / 403)"| B
    C -->|"Sí (200 + JWT + usuario)"| D["Guardar sesión en sessionStorage / memoria"]
    D --> E["Redirigir según usuario.rol"]
    E --> F{"¿Petición API devuelve 401?"}
    F -->|"Sí (token expirado)"| G["Mostrar aviso de sesión expirada y volver a Login"]
    F -->|"No"| E
```

- **Almacenamiento recomendado:** Guardar `access_token` y el objeto `usuario` en `sessionStorage` (o memoria + `sessionStorage` para sobrevivir recargas de pestaña sin persistir indefinidamente tras cerrar el navegador).
- **Cabecera automática:** Todo llamado al adaptador `HTTP_PILOT` debe adjuntar `Authorization: Bearer <access_token>`.
- **Cierre de sesión (Logout):** Botón visible en la barra superior / menú de perfil que limpia `sessionStorage`, limpia estado en memoria de la entidad activa y regresa a la pantalla de Login.
- **Temporizador de sesión:** Dado que el JWT del backend expira a las `8 horas` (`expires_in: 28800`), mostrar un aviso no intrusivo cuando falten 10 minutos para expirar.

---

## 3. Catálogo de Roles Clave del Sistema

### 3.1 Roles de Clientes / Titulares Institucionales (Foco: claridad, saldos y canjes)

Estos tres roles comparten la estructura base de **"Portal del Cliente Institucional"**, pero adaptan su lenguaje y catálogo de beneficios según su modalidad:

| Rol (`rol` en BD) | Usuario ejemplo (`seed.js`) | Enfoque principal en la UI | Permisos clave |
| :--- | :--- | :--- | :--- |
| **`jefe_comunal`** | `jefe.figueroa@reciclave.local` | Seguimiento de puntos de su comuna, nivel de llenado, tokens acumulados y canje por servicios comunitarios (aseo, electricidad, agua). | Ver puntos de su `entidad_id`, ver movimientos/ledger de su entidad, solicitar canjes del catálogo `comunal`. |
| **`enlace_empresarial`** | `enlace.empresas@reciclave.local` | Reporte de impacto/reciclaje corporativo, control de topes mensuales y canje por incentivos comerciales o tributarios. | Ver puntos de su centro comercial/empresa, consultar historial, solicitar canjes del catálogo `empresarial`. |
| **`representante_educativo`** | `representante.educativo@reciclave.local` | Seguimiento de puntos escolares/universitarios y solicitud de dotación de equipos, mobiliario o mejoras de infraestructura. | Ver puntos de su institución, consultar movimientos, solicitar canjes del catálogo `educativa`. |

### 3.2 Roles Operativos y de Gestión (Foco: velocidad, trazabilidad y control)

| Rol (`rol` en BD) | Usuario ejemplo (`seed.js`) | Enfoque principal en la UI | Permisos clave |
| :--- | :--- | :--- | :--- |
| **`chofer_operador`** *(antes `chofer` en frontend)* | `chofer@reciclave.local` | **Interfaz móvil de campo:** ver ruta asignada del día, navegar parada por parada y registrar pesaje con fotos (incluso sin internet mediante cola offline). | Ver rutas asignadas, actualizar estado de ruta (`PATCH /api/rutas/:id/estado`), registrar retiros y evidencias (`POST /api/retiros-pesaje`). |
| **`planta`** *(definido en `schema.sql`, pendiente en UI)* | *(Por crear en seed)* | **Recepción y compactación:** validar lotes que llegan de ruta, registrar merma/calidad en planta y confirmar cierre de lote. | Ver rutas en tránsito/llegada, registrar recepción y pesaje de verificación en planta, consultar alertas de calidad. |
| **`administrador`** | `admin@reciclave.local` | **Centro de control:** mapa global de los 16 puntos, generación y asignación de rutas, auditoría 1/10, aprobación/rechazo de canjes, reversos y configuración de tasas/topes. | Acceso global a entidades, puntos, rutas, auditorías, aprobación de canjes, reversos (`POST /api/movimientos/reverso`) y configuración económica. |

### 3.3 Rol Diferido (Fase futura)

| Rol (`rol` en BD) | Estado actual | Cómo tratarlo en la interfaz |
| :--- | :--- | :--- |
| **`ciudadano`** | Bloqueado en `SYSTEM_PHASE === "piloto"` (`auth.js` línea 122). | No habilitar registro abierto en piloto. Si intenta iniciar sesión, mostrar pantalla informativa clara indicando que la billetera individual / QR personal estará disponible en la fase de lanzamiento completo. |

---

## 4. Matriz de Permisos por Módulo

| Módulo / Vista | `jefe_comunal` / `enlace_empresarial` / `representante_educativo` | `chofer_operador` | `planta` | `administrador` |
| :--- | :---: | :---: | :---: | :---: |
| **Resumen / Dashboard** | Propio de su entidad | Resumen de su ruta | Lotes por recibir | Global (16 puntos + KPIs) |
| **Mapa y Niveles IoT** | Solo sus puntos (o vista lectura) | Puntos de su ruta / alertas | Solo lectura | Todos los puntos + filtros + simulación |
| **Movimientos y Saldo (Ledger)** | Solo su entidad | Sin acceso | Sin acceso | Todas las entidades + reversos |
| **Solicitud de Canjes** | Crear solicitud (su catálogo) | Sin acceso | Sin acceso | Aprobar / Rechazar canjes |
| **Rutas de Recolección** | Sin acceso | Ver y actualizar estado | Ver rutas entrantes | Generar, asignar y monitorear |
| **Pesaje y Retiro (Evidencias)** | Sin acceso | Registrar retiro + 2 fotos + offline | Verificación en planta | Auditoría de retiros (1/10) |
| **Configuración (Tasas y Topes)** | Solo lectura (tasas vigentes) | Sin acceso | Solo lectura | Gestión de tasas, topes y usuarios |
