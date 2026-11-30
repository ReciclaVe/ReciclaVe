# 02 · Sistema de Diseño, Paleta de Colores y Mejoras de Interfaz Gráfica

> **Propósito:** Definir la evolución visual de ReciclaVe para pasar de un prototipo en pestañas planas (`index.html`) a una interfaz moderna, clara y óptima tanto para clientes institucionales como para operadores de campo, **respetando la paleta verde aprobada**.

---

## 1. Paleta de Colores (Base aprobada + Ajustes de refinamiento)

La paleta actual tiene el visto bueno porque transmite identidad ecológica, sobriedad institucional y buen contraste. Se propone **conservar los colores base** e introducir tokens complementarios para jerarquía visual, estados de advertencia/éxito y un selector explícito de modo Claro/Oscuro.

### 1.1 Tokens de Color — Modo Claro (por defecto)

| Token CSS | Valor actual | Ajuste propuesto | Uso recomendado |
| :--- | :--- | :--- | :--- |
| `--bg` | `#f2f5f2` | Mantener `#f2f5f2` | Fondo general del lienzo de la aplicación. |
| `--surface` | `#ffffff` | Mantener `#ffffff` | Tarjetas, modales, barra lateral y barra superior. |
| `--surface-alt` | *(Nuevo)* | `#f8faf8` | Cabeceras de tabla, filas alternas y áreas secundarias. |
| `--text` | `#17231d` | Mantener `#17231d` | Títulos y texto principal (contraste AAA sobre blanco). |
| `--muted` | `#5b6b62` | Mantener `#5b6b62` | Subtítulos, etiquetas secundarias y metadatos. |
| `--border` | `#d3ddd6` | `#dce5df` (ligeramente más sutil) | Bordes de tarjetas, inputs y divisores. |
| `--accent` | `#176b4f` | Mantener `#176b4f` | Botones primarios, enlaces activos, foco y marca. |
| `--accent-hover` | *(Nuevo)* | `#11543d` | Estado `:hover` / `:active` de botones primarios. |
| `--accent-soft` | `#e4f1e9` | Mantener `#e4f1e9` | Fondos de badges, elemento activo en menú lateral y banners suaves. |
| `--success` | *(Nuevo)* | `#1b7a46` | Confirmaciones, retiro acreditado, estado óptimo (<60%). |
| `--warning` | `#b77800` | `#b45309` (ámbar más legible sobre blanco) | Umbral medio de llenado (60%–79%) y estados pendientes. |
| `--warning-soft` | *(Nuevo)* | `#fef3c7` | Fondo de badges de advertencia en modo claro. |
| `--danger` | `#b9382a` | Mantener `#b9382a` | Alerta crítica (>=80%), errores de validación y rechazos. |
| `--danger-soft` | *(Nuevo)* | `#fdecea` | Fondo de badges de alerta y filas en estado crítico. |

### 1.2 Tokens de Color — Modo Oscuro (`[data-theme="dark"]`)

El código actual ya define variables en `:root[data-theme="dark"]`, pero **no existe un botón para activarlo**. Se propone:

- Mantener los valores aprobados: `--bg: #101814`, `--surface: #19251e`, `--text: #e7eee9`, `--muted: #a4b4aa`, `--border: #304238`, `--accent: #61c69e`, `--accent-soft: #203a2e`, `--danger: #ff8875`, `--warning: #ffc56d`.
- Agregar un **botón de cambio de tema (Sol / Luna)** en la barra superior, guardando la preferencia en `localStorage` (`reciclave-theme`) y respetando `prefers-color-scheme` en la primera visita.
- En modo oscuro, ajustar los botones primarios para usar texto oscuro (`#0d1912`) sobre `--accent` (`#61c69e`), garantizando contraste WCAG AA+ (actualmente `color: #fff` sobre `#61c69e` tendría bajo contraste).

---

## 2. Arquitectura de Layout (App Shell Profesional)

Actualmente `index.html` apila un banner sticky, un header simple y una barra horizontal de pestañas (`<nav id="tabs">`). Para hacerlo más profesional y escalable:

### 2.1 Estructura en Escritorio (`>= 960px`)

```text
+-----------------------------------------------------------------------+
|  [Logo ReciclaVe]   [Título de sección]     [Estado Red] [Tema] [Perfil v] |
+-----------------+-----------------------------------------------------+
|                 |                                                     |
|  NAVEGACIÓN     |   ÁREA DE CONTENIDO PRINCIPAL                       |
|  LATERAL        |   (Ancho máximo fluido hasta 1280px)                |
|  (Sidebar)      |                                                     |
|                 |   +-------------+ +-------------+ +-------------+   |
|  > Resumen      |   | KPI 1       | | KPI 2       | | KPI 3       |   |
|  > Mapa IoT     |   +-------------+ +-------------+ +-------------+   |
|  > Movimientos  |                                                     |
|  > Canjes       |   +---------------------------------------------+   |
|  -------------  |   | Tarjeta principal (Mapa / Tabla / Form)     |   |
|  [Rol activo]   |   +---------------------------------------------+   |
|  [Cerrar sesión]|                                                     |
+-----------------+-----------------------------------------------------+
```

### 2.2 Estructura en Móvil (`< 960px`) — Clave para Choferes y Clientes

- **Barra superior compacta:** Botón hamburguesa (o título), indicador de red (*Online / Offline + cola*) y acceso al perfil/logout.
- **Navegación inferior fija (Bottom Bar) para roles de campo (`chofer_operador`):** Máximo 3–4 accesos directos con ícono + etiqueta (*Mi Ruta*, *Pesaje*, *Mapa*) con área táctil mínima de `48x48px`.
- **Menú deslizable (Drawer) para roles administrativos/institucionales:** Evita el scroll horizontal incómodo de las pestañas actuales.

---

## 3. Mejoras Específicas de UI/UX

### 3.1 Reemplazo del Banner de Demo Permanente
- **Problema actual:** `.demo-banner` ocupa altura fija arriba todo el tiempo mezclando "Beta", estado de conexión y botón "Reiniciar demo".
- **Mejora:**
  - Mover el **estado de conexión / cola offline** a una píldora discreta en la barra superior (`● En línea` o `● Sin conexión · 2 pendientes` con botón *Sincronizar* solo cuando haya cola).
  - Mostrar un distintivo compacto `ENTORNO DEMO` solo cuando el usuario haya entrado sin backend real, y mover *"Reiniciar demo"* dentro del menú de perfil o configuración.

### 3.2 Tarjetas de KPIs y Progreso Visual
- En lugar de números planos en `.stats`, usar tarjetas con:
  - **Ícono semántico** + etiqueta clara (ej. *"Saldo disponible"*, *"Equivalente estimado"*).
  - **Barras de progreso** para los topes mensuales (*Emisión: 12.400 / 50.000 tokens* y *Canje: 3.000 / 30.000 tokens*) con cambio de color al acercarse al 85% del tope.
  - **Indicadores de llenado de contenedores** con barra visual además del porcentaje numérico y badge de color (`<60%` verde, `60–79%` ámbar, `>=80%` rojo).

### 3.3 Tablas Optimizadas para Clientes y Móvil
- **Problema actual:** Las tablas (`#containers-table`, `#movement-table`, `#audit-redemptions`) requieren scroll horizontal en teléfono.
- **Mejora:**
  - En escritorio: tablas con cabecera fija suave (`--surface-alt`), paginación o límite visible con búsqueda rápida por nombre/sector.
  - En móvil (`< 640px`): transformar cada fila en una **tarjeta apilada (Card Row)** con los datos clave arriba y la acción/badge abajo a la derecha.
  - Agregar **estados vacíos (Empty States)** claros: en lugar de una fila `"Sin movimientos registrados"`, mostrar un bloque centrado con mensaje guía (ej. *"Aún no hay retiros acreditados este mes. Cuando el operador registre el primer pesaje, verás tus tokens aquí."*).

### 3.4 Notificaciones, Confirmaciones y Feedback
- **Problema actual:** `confirm("¿Reiniciar la demo...")` usa el diálogo nativo del navegador y `#notice` aparece arriba empujando el contenido.
- **Mejora:**
  - **Sistema de Toasts flotantes** (esquina superior derecha en escritorio, inferior en móvil) con auto-cierre a los 4–5 segundos y botón de cerrar, manteniendo `aria-live="polite"`.
  - **Modales de confirmación** estilizados para acciones críticas (aprobar/rechazar canje, ejecutar reverso administrativo, cerrar sesión con cola offline pendiente, reiniciar demo).

### 3.5 Tipografía y Jerarquía
- Mantener la pila `Inter, system-ui, sans-serif` y aplicar `font-variant-numeric: tabular-nums` en **todos los montos de tokens, pesos (kg), porcentajes de llenado y coordenadas** para que las columnas numéricas alineen perfectamente.
- Escala recomendada:
  - Título de página (`h1`): `22px–26px`, peso `700`.
  - Título de tarjeta (`h2`): `17px–18px`, peso `650`.
  - Valor KPI principal: `28px–36px`, peso `800`, `tabular-nums`.
  - Cuerpo / tablas: `14px–15px`.
  - Metadatos / ayuda: `12px–13px`.
