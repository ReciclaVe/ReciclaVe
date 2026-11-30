# 03 · Guía de Pantallas, Flujos UX por Rol y Hoja de Ruta

> **Propósito:** Detallar cómo debe verse y comportarse cada módulo según el tipo de usuario (Clientes Institucionales vs. Operación en Campo vs. Planta vs. Administración), junto con una hoja de ruta ordenada para implementar los cambios sobre el proyecto actual.

---

## 1. Experiencia para Clientes Institucionales
*(Aplica a `jefe_comunal`, `enlace_empresarial` y `representante_educativo`)*

Los clientes no necesitan ver controles técnicos (como claves de idempotencia o simulación de llenado), sino **transparencia sobre sus contenedores, sus tokens acumulados y cómo canjearlos**.

### 1.1 Vista: Resumen Institucional (Inicio al iniciar sesión)
1. **Encabezado contextual:** Nombre de la entidad (ej. *Comuna Sector Figueroa*), insignia de modalidad (*Comunal / Empresarial / Educativa*) y sector.
2. **Fila de KPIs (3 tarjetas):**
   - **Saldo disponible:** Tokens enteros en grande + equivalente estimado en USD (`1 token = USD 0,01`).
   - **Progreso de emisión mensual:** Barra visual (`ej. 1.200 / 50.000 tokens`) con porcentaje usado.
   - **Progreso de canje mensual:** Barra visual (`ej. 0 / 30.000 tokens`).
3. **Estado de mis contenedores:** Tarjetas rápidas por cada punto asignado a la entidad mostrando nombre, barra de llenado (`%`) y estado (*Normal*, *Por recoger*, *Alerta >=80%*).

### 1.2 Vista: Mis Movimientos (Ledger)
- Filtros simples por tipo (*Todos*, *Emisiones*, *Canjes*, *Reversos*) y mes.
- Tabla limpia (tarjetas en móvil) con: Fecha legible, Tipo con badge de color, Material/Referencia, Variación (`+160` en verde / `-100` en rojo) y Saldo resultante.

### 1.3 Vista: Solicitar y Seguir Canjes
- **Catálogo visual en tarjetas** (en lugar de un `<select>` plano) filtrado automáticamente por la modalidad del cliente:
  - *Comunal:* Tasa de aseo (prioritario), Electricidad (convenio), Agua (convenio).
  - *Empresarial:* Descuento comercial aliado, Beneficio operativo, Incentivo tributario/municipal.
  - *Educativa:* Dotación de equipos, Mesas y sillas escolares, Mobiliario escolar, Mejoras de infraestructura.
- **Formulario guiado:** Al elegir beneficio y cantidad de tokens, mostrar en tiempo real:
  - Equivalente en USD.
  - Saldo restante tras el canje.
  - Validación instantánea si supera el saldo o el tope mensual (sin esperar al `submit`).
- **Historial de solicitudes propias:** Lista con el código (`CNJ-XXXXXX`) y estado visual (*Pendiente de aprobación*, *Aprobado*, *Rechazado*).

---

## 2. Experiencia para Operación en Campo (`chofer_operador`)

El chofer usa el sistema desde un teléfono o tablet en movimiento, muchas veces con conectividad intermitente. La interfaz debe ser **Mobile-First**, con pocos pasos y botones grandes.

### 2.1 Vista: Mi Ruta del Día
- **Resumen superior:** Cantidad de paradas pendientes (`>= 80%`), distancia estimada (`km`) y botón para cambiar estado de la ruta (*Pendiente* → *En curso* → *Completada*).
- **Mapa + Lista numerada interactiva:** Cada parada muestra orden (`#1`, `#2`...), nombre del punto, sector, `%` de llenado y dos acciones directas:
  - **Abrir en GPS / Mapas** (enlace externo con latitud/longitud).
  - **Registrar pesaje aquí** (lleva directo al formulario de pesaje con ese punto ya preseleccionado).

### 2.2 Vista: Pesaje y Retiro (Flujo en 3 pasos)
En lugar de un formulario largo con campos técnicos expuestos:
1. **Paso 1 — Punto y Material:** Selector de punto (autocompleta la entidad titular en un badge informativo), selector de material con botones rápidos (*Aluminio, Plásticos, Metales, Papel/Cartón, Vidrio*), peso neto en `kg` (`0.1–200`) y selector visual de calidad (*Limpio 1.0* / *Contaminado 0.5*).
   - Mostrar en vivo una tarjeta destacada: **"Se acreditarán: X tokens"**.
   - Ocultar `clave_idempotencia` de la vista principal (generarla automáticamente en segundo plano o mostrarla solo en detalle técnico colapsable).
2. **Paso 2 — Evidencia Fotográfica:** Dos zonas grandes táctiles (*"Tomar/subir foto de báscula"* y *"Tomar/subir foto de material"*) con vista previa inmediata, indicador de tamaño/formato válido y botón para reemplazar foto.
3. **Paso 3 — Confirmación y Cola Offline:** Botón grande **"Registrar retiro y acreditar"**. Si no hay internet, mostrar confirmación clara: *"Guardado en cola local (pendiente de sincronización)"* sin bloquear el trabajo del operador.

---

## 3. Experiencia para Planta (`planta`) — Nuevo módulo en UI

El esquema SQL (`backend/schema.sql`) ya contempla el rol `planta`, pero aún no tiene vistas en `index.html`. Se propone incluir un módulo enfocado en:

1. **Rutas entrantes:** Ver rutas marcadas como *En curso* o *Completadas* con su listado de puntos y materiales estimados.
2. **Verificación y recepción de lote:**
   - Seleccionar ruta/retiro recibido.
   - Registrar peso verificado en planta vs. peso reportado en punto.
   - Registrar observaciones de compactación / separación por material.
3. **Historial de lotes procesados:** Registro trazable de entradas a planta.

---

## 4. Experiencia para Administración (`administrador`)

El administrador necesita visión global de la red de 16 puntos, capacidad de respuesta operativa y control financiero/auditoría.

### 4.1 Vista: Centro de Control y Mapa Global
- **KPIs globales:** Total de puntos activos (`16`), puntos en alerta `>=80%`, retiros del mes y canjes pendientes por aprobar.
- **Mapa interactivo mejorado:** Filtros por modalidad, sector y alerta, con leyenda clara y panel lateral o tabla sincronizada al hacer clic en un marcador.
- **Acción de demostración aislada:** El botón *"Simular llenado"* debe aparecer únicamente si el entorno está en modo demo, nunca en producción.

### 4.2 Vista: Gestión de Rutas
- Visualización de puntos críticos (`>= 80%`), cálculo de ruta óptima (OSRM o vecino más cercano como respaldo), asignación explícita a un chofer registrado y seguimiento de estado (*Pendiente*, *En curso*, *Completada*).

### 4.3 Vista: Auditoría, Canjes y Reversos
- **Pestaña/Sección Canjes pendientes:** Lista prioritaria con botón **Aprobar** (verde) y **Rechazar** (rojo) con modal de confirmación que muestre el saldo actual de la entidad antes de debitar.
- **Pestaña/Sección Auditoría 1/10:** Filtro para ver retiros marcados para revisión (`seleccionado_auditoria = 1`), visualización de las dos fotos de evidencia y su hash `SHA-256`.
- **Reversos administrativos:** Formulario protegido con confirmación para ejecutar `POST /api/movimientos/reverso` indicando motivo obligatorio.

### 4.4 Vista: Configuración y Usuarios
- Tabla de tasas vigentes por material (Aluminio, Plásticos, Metales ferrosos, Papel/Cartón, Vidrio).
- Resumen de topes mensuales por entidad (`50.000` emisión / `30.000` canje).
- Gestión básica de usuarios y estado (`activo` / `suspendido`) para preparar la operación multiusuario.

---

## 5. Hoja de Ruta Sugerida para Empezar a Trabajar

Orden recomendado para pasar de esta guía a código sin romper la compatibilidad con el backend actual:

| Fase | Objetivo | Archivos involucrados (a futuro) |
| :--- | :--- | :--- |
| **Fase 1 · Base visual y Login** | Implementar CSS del App Shell, tokens claro/oscuro con botón toggle, pantalla de Login conectada a `POST /api/auth/login` y manejo de JWT en `sessionStorage`. | `index.html` (o refactor modular en `frontend/`), `backend/handlers/auth.js` (ya listo). |
| **Fase 2 · RBAC y Vistas de Cliente** | Reemplazar `#role-select` por lectura de `usuario.rol`, bloquear entidad asignada y construir el Resumen Institucional + Catálogo visual de Canjes. | `frontend/`, `backend/handlers/redemptions.js`, `backend/handlers/ledger.js`. |
| **Fase 3 · UX Móvil de Chofer** | Implementar barra inferior móvil para `chofer_operador`, tarjetas de ruta con enlace a mapas y flujo de pesaje en 3 pasos con cola offline. | `frontend/`, `backend/handlers/pickups.js`, `backend/handlers/routes.js`. |
| **Fase 4 · Centro Admin y Módulo Planta** | Añadir modales de confirmación, sistema de toasts, vista de evidencias en auditoría 1/10, reversos y crear endpoints/vistas para el rol `planta`. | `frontend/`, `backend/seed.js`, `backend/server.js` (nuevas rutas para `planta`). |
