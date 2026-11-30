# Sistema informático: arquitectura, tokens y reglas de negocio

> **Fecha:** 29 nov 2026
> **Autor:** @J. Chávez
> **Versión:** v3 — Arquitectura por fases (Prototipo institucional y Lanzamiento completo)

Este documento describe la parte informática del proyecto tal como está contemplada hoy y registra los cambios incorporados. Distingue lo implementado en la demo, lo diseñado para el prototipo/piloto (modalidades **comunal**, **empresarial** y **educativa**) y lo previsto para el lanzamiento completo (incorporación de la modalidad **individual** con QR). La demo utiliza datos simulados y no es apta para uso real. El cuadro de exigencias de las autoridades de la universidad permanece en la sección 13 para completarlo.

---

## 1. Alcance y estado

| Componente | Estado |
|---|---|
| Aplicación web del piloto (`index.html`) | Implementada con pantalla de Login JWT, RBAC para los 5 roles del piloto (`jefe_comunal`, `enlace_empresarial`, `representante_educativo`, `administrador`, `chofer_operador`), bloqueo informativo para `ciudadano` y `planta`, y Modo Demo Local separado |
| Nodo IoT del contenedor (ESP32-S3 Wi-Fi, sensor de nivel y pesaje) | Diseñado y presupuestado; integración física y prueba de campo de 168 h pendientes |
| Servidor, base de datos y autenticación | Implementados en Node.js 22 con soporte dual **PostgreSQL (Supabase)** para despliegue en **Railway** y **SQLite** local; incluye JWT (8 h) para usuarios y tokens de dispositivo con privilegios mínimos (`X-Device-Token`) para `POST /api/lecturas` |
| Pesaje de retiro en fase piloto | Incluido para el piloto: báscula de plataforma, operador y teléfono (acreditación a cuentas comunales, empresariales o educativas con doble foto y auditoría 1/10) |
| Modalidad individual (billetera, QR personal y canje ciudadano) | Fuera del alcance del prototipo/piloto; bloqueada en fase piloto y prevista para el lanzamiento completo |
| Integración con servicios públicos, alcaldías y aliados | Pendiente de convenios y cotizaciones; el flujo definitivo de aprobación de canjes y los topes finales por entidad siguen abiertos |

> **Nota sobre alcance por fases:** En la fase de prototipo y piloto operan exclusivamente cuentas institucionales/colectivas: **Comunal**, **Empresarial** y **Educativa**. La modalidad **Individual** (identificación por QR personal, billetera ciudadana y canje individual) se incorpora en la fase de lanzamiento completo.

---

## 2. Arquitectura por capas

La tecnología de las capas 3 y 4 constituye una propuesta de referencia sujeta a definición técnica.

| Capa | Componentes | Estado |
|---|---|---|
| **1. Nodo en el contenedor** | ESP32-S3 con Wi-Fi integrado, sensor ultrasónico impermeable (`JSN-SR04`), celda de carga de 10 kg con `HX711`, sensores de temperatura y tapa (previstos), batería Li-ion 18650 con `TP4056` y panel solar de 5 V y 200 mA | Diseño del prototipo; sin mediciones |
| **2. Comunicación** | El ESP32-S3 envía telemetría por Wi-Fi directamente a la API HTTP; no se usa LoRa ni gateway dedicado | Decisión del prototipo; transporte y cobertura por validar |
| **3. Servidor de red y datos** | API HTTP en Node.js y base de datos PostgreSQL (Supabase en despliegue Railway) / SQLite local; `POST /api/lecturas` persiste lecturas autenticadas mediante token de dispositivo con privilegios mínimos (`X-Device-Token`) | API y autenticación de dispositivo implementadas; falta integrar firmware Wi-Fi y prueba de 168 h |
| **4. Plataforma** | Backend propio con autenticación JWT, ledger inmutable de movimientos, gestión de rutas, canjes y aprovisionamiento de nodos Wi-Fi | Implementado para piloto (desplegable en Railway + Supabase) |
| **5. Aplicaciones web** | **Prototipo/piloto:** 5 roles operativos (`jefe_comunal`, `enlace_empresarial`, `representante_educativo`, `administrador`, `chofer_operador`) con Login JWT y Modo Demo separado. **Fase posterior:** `planta` (no habilitado en piloto). **Lanzamiento completo:** portal/billetera individual `ciudadano` con QR | Implementada para piloto |

---

## 3. Modelo de datos (propuesto)

| Entidad | Campos principales |
|---|---|
| `Usuario` | `id`, `rol`, `entidad_id` (comuna, empresa o institución educativa, si aplica), `estado`. Cédula cifrada/huella y QR personal habilitados solo en lanzamiento completo |
| `EntidadBeneficiaria` | `id`, `nombre`, `tipo` (`comunal` \| `empresarial` \| `educativa`), `sector_ubicacion`, `saldo_derivado`, `topes_mensuales` |
| `Punto` | `id`, `nombre`, `entidad_id` (comuna/empresa/institución), `sector`, `latitud`, `longitud`, `fuente_coordenada`, `tipo` |
| `LecturaContenedor` | `punto_id`, `entidad_id`, `timestamp`, `distancia_cm`, `ocupacion_pct`, `peso_acumulado_kg`, `bateria_v`, `temperatura_c`, `tapa_abierta` |
| `RetiroPesaje` | `id`, `punto_id`, `titular_id` (entidad beneficiaria en piloto; incluye usuario individual en lanzamiento), `timestamp`, `operador_chofer_id`, `material`, `peso_neto_kg`, `calidad`, `fotos` (báscula y material), `tokens_emitidos`, `estado_envio`, `clave_idempotencia` |
| `MovimientoTokens` | `id`, `titular_id`, `tipo` (`emision` \| `canje`), `cantidad_entera`, `referencia_id` (retiro/entrega o canje), `saldo_resultante`, `timestamp` |
| `Canje` | `id`, `titular_id` (comuna, empresa, institución educativa o ciudadano en lanzamiento), `tipo_beneficio_servicio`, `cantidad`, `clave_canje`, `estado`, `autorizado_por_id` |
| `TasaEmision` | `id`, `material`, `modalidad` (`comunal` \| `empresarial` \| `educativa` \| `individual`), `tokens_por_10kg`, `vigencia` |
| `Ruta` | `id`, `fecha`, `puntos`, `orden`, `distancia_estimada_km`, `chofer_id`, `estado` |

> **Regla de integridad de saldo:** Todo saldo (`comunal`, `empresarial`, `educativo` y, en lanzamiento completo, `individual`) debe reconstruirse siempre a partir del historial de `MovimientoTokens`, sin edición directa. En el prototipo no existen saldos individuales de usuario (ver sección 12).

---

## 4. Roles y permisos

| Rol | Fase | Permisos y responsabilidades |
|---|---|---|
| **Jefe comunal** | Prototipo / Piloto | Iniciar sesión; ver estado de recolección de su comuna/puntos; ver niveles, alertas, retiros/pesajes y saldo comunal; solicitar/gestionar canjes en servicios públicos (aseo, agua, electricidad) según convenio |
| **Enlace empresarial** | Prototipo / Piloto | Iniciar sesión; consultar entregas/retiros de sus puntos comerciales o industriales, saldo empresarial y canjear beneficios/descuentos comerciales acordados |
| **Representante educativo** | Prototipo / Piloto | Iniciar sesión; consultar recolección en su plantel/institución, saldo educativo y solicitar canjes por dotación de equipos, mesas, mobiliario o mejoras escolares |
| **Administrador** | Prototipo / Piloto | Ver registro completo, rutas, usuarios, entidades beneficiarias, tasas, topes, auditoría, aprobación de canjes y configuración |
| **Chofer / Operador** | Prototipo / Piloto | Ver rutas asignadas y estado de contenedores llenos; actualizar avance de ruta; registrar pesaje al retirar y enviar evidencia fotográfica |
| **Ciudadano (Individual)** | Lanzamiento completo | Ver su billetera personal y código QR, buscar puntos cercanos, acreditar entregas individuales y canjear tokens por beneficios personales |
| **Planta** | Previsto (Fase 2) | Registrar recepción y trazabilidad consolidada por material; fuera del piloto |

> **Control de acceso:** La aplicación exige inicio de sesión JWT, permisos por rol y vinculación estricta a la entidad beneficiaria o ruta asignada. Para presentaciones sin servidor existe un **Modo Demo Local** explícitamente separado. Los 5 roles operativos del piloto son `jefe_comunal`, `enlace_empresarial`, `representante_educativo`, `administrador` y `chofer_operador`; tanto `ciudadano` (lanzamiento completo) como `planta` (fase posterior) permanecen bloqueados en fase piloto.

---

## 5. Flujos principales

1. **Alerta y ruta (Prototipo y Lanzamiento):**
   El nodo mide la distancia $D$ y calcula el porcentaje de ocupación:
   $$O = \frac{H - D}{H} \times 100$$
   Al llegar al $80\%$ se genera una alerta. El administrador genera una ruta con los contenedores sobre el umbral, ordenados por cercanía, y el chofer la recibe.

2. **Retiro, pesaje y acreditación institucional (Prototipo / Piloto):**
   El chofer/operador llega al punto (`comunal`, `empresarial` o `educativo`), pesa el material retirado en la báscula de plataforma, registra punto, material, calidad y fotos obligatorias. La aplicación envía de inmediato el registro al servidor, que valida el punto y acredita los tokens al saldo de la comuna, empresa o institución educativa correspondiente. Si no hay conexión, el registro queda en cola local y sincroniza posteriormente.

3. **Entrega y acreditación individual con QR (Lanzamiento completo):**
   El ciudadano presenta su QR personal en el punto de recepción; el operador lo escanea, registra peso, material, calidad y evidencia fotográfica, y el sistema acredita los tokens a su billetera individual.

4. **Canje por modalidad:**
   - **Prototipo / Piloto:** El representante comunal, empresarial o educativo selecciona el beneficio disponible (servicios públicos para comunas; descuentos/beneficios comerciales para empresas; equipos, mesas o mobiliario para instituciones educativas), valida saldo y tope, y genera una clave de canje sujeta a convenio.
   - **Lanzamiento completo:** Se habilita además el canje individual ciudadano.

5. **Cierre mensual (previsto):**
   Conciliación de tokens emitidos y canjeados por modalidad (`comunal`, `empresarial`, `educativa` e `individual`) con el fondo de respaldo y reporte a la alcaldía y aliados.

---

## 6. Sistema de tokens

### Definición y valoración
- Crédito interno, no transferible y no negociable, canjeable por descuentos en servicios, beneficios comerciales o dotación física según la modalidad del titular.
- **Equivalencia base:** $\text{1 token} = \text{USD } 0{,}01$.
- Los saldos son siempre **números enteros**.

### Fórmula de emisión
$$\text{tokens} = \text{round}\left(\frac{\text{peso\_kg}}{10} \times \text{tasa\_material} \times \text{factor\_calidad}\right)$$

Donde:
- $\text{factor\_calidad} = 1{,}0$ (material limpio)
- $\text{factor\_calidad} = 0{,}5$ (material contaminado)

### Tabla de tasas por material

| Material | Tokens por 10 kg limpios | Equivalente (USD) |
|---|---|---|
| Aluminio | 120 – 200 | USD 1,20 – 2,00 |
| Plásticos (PET, PE, PP) | 50 – 100 | USD 0,50 – 1,00 |
| Metales ferrosos | 20 – 40 | USD 0,20 – 0,40 |
| Papel y cartón | 20 – 35 | USD 0,20 – 0,35 |
| Vidrio | 5 – 15 | USD 0,05 – 0,15 |

> Los residuos orgánicos siguen fuera de alcance en esta fase. Las tasas de la demo utilizan un valor fijo dentro de cada rango.

### Modalidades y destino del canje por fase

| Modalidad | Fase de activación | Titular del saldo | Destino del canje |
|---|---|---|---|
| **Token Comunal** | Prototipo / Piloto | Comuna / sector | Descuentos en servicios públicos comunales: tasa de aseo (prioritario), electricidad y agua (sujeto a convenio) |
| **Token Empresarial** | Prototipo / Piloto | Comercio / empresa / industria | Descuentos comerciales, beneficios operativos o incentivos tributarios/municipales según convenio y tope |
| **Token Educativo** | Prototipo / Piloto | Institución educativa / plantel | Dotación de equipos, mesas, sillas, mobiliario escolar y mejoras de infraestructura educativa |
| **Token Individual** | Lanzamiento completo | Ciudadano (billetera + QR) | Descuentos individuales en servicios (aseo, electricidad, agua) y beneficios personales aliados |

### Topes, control y economía
- **Tope mensual de emisión:** parametrizable por entidad/modalidad y alineado al $10\text{--}12\%$ de los ingresos del mes, con ajuste proporcional si se supera.
- **Tope de canje mensual:** límite máximo canjeable por período para cada comuna, empresa, institución educativa (y por usuario en lanzamiento completo).
- **Auditoría y validación:** auditoría de $1$ de cada $10$ retiros/entregas; límites diarios por punto/ruta (y por ciudadano en lanzamiento completo); revisión de pureza y evidencia fotográfica obligatoria.
- **Economía del token (estimación):** pago promedio de unos $\text{USD } 0{,}05/\text{kg}$; costo de unos $\text{USD } 48\text{--}50$ por tonelada desviada; en el piloto, $\text{USD } 1.700$, $3.300$ y $4.900$ al mes (escenarios conservador, intermedio y favorable).
- **Pendiente de definir:** vencimiento de tokens, custodia del fondo de respaldo por modalidad, catálogo cerrado de dotación educativa (equipos, mesas, etc.), anulación de retiros erróneos y liquidación a recolectores.

---

## 7. Identidad, QR y privacidad (por fases)

- **Prototipo / Piloto (`Comunal`, `Empresarial` y `Educativa`):**
  No se utiliza QR personal ni se capturan o almacenan cédulas de ciudadanos, ya que las acreditaciones van directamente a cuentas institucionales mediante el pesaje del retiro. La privacidad se aplica a los usuarios administradores/representantes del sistema y a los datos agregados por entidad.
- **Lanzamiento completo (`Modalidad Individual`):**
  Se activa la identificación del ciudadano únicamente mediante escaneo de QR personal (sin campo manual de cédula). En producción, el QR debe emplear un identificador firmado criptográficamente (nunca cédula en texto plano).
- **Reglas transversales de protección de datos:**
  No se consultan ni envían cédulas a servicios externos; las coordenadas de usuario solo se envían a OSRM al trazar una ruta con aviso explícito; se exige consentimiento, minimización de datos, cifrado en tránsito y reposo, control de acceso por rol y registros de auditoría.

---

## 8. Pesaje

| Nivel | Equipo | Uso |
|---|---|---|
| **Piloto** | Báscula electrónica de plataforma (100–150 kg) con operador y teléfono | Puntos comunales, empresariales y educativos en la fase piloto; envío inmediato al servidor |
| **Integrada (Lanzamiento)** | Plataforma con celdas de carga, `HX711` y `ESP32` con lector QR | Puntos fijos de recepción individual y comercial en lanzamiento completo |
| **Planta (Fase 2)** | Báscula de mayor capacidad | Grandes generadores y trazabilidad en planta |

> **Alcance del pesaje:** El piloto opera exclusivamente con báscula de plataforma y teléfono. La celda de 10 kg del contenedor mide peso acumulado/nivel y no sustituye el pesaje de cada retiro. Calibración periódica con pesas patrón y verificación de metrología legal (Sencamer).

---

## 9. Mensajes del nodo (propuesta)

- **Payload de lectura:** `nodo_id`, `punto_id`, `entidad_id` (comuna/empresa/institución), `timestamp`, `distancia_cm`, `ocupacion_pct`, `peso_acumulado_kg`, `voltaje_bateria_v`, `temperatura_c` y `estado_tapa`.
- **Frecuencia:** definida según presupuesto energético.
- **Procesamiento en borde:** filtro de mediana, compensación por temperatura, descarte de lecturas con la tapa abierta y alerta al $80\%$ de ocupación.

---

## 10. Ruteo

- **Demo y Piloto:** el administrador selecciona contenedores con llenado superior a $80\%$, los ordena por vecino más cercano desde la planta y obtiene el trazado vial con OSRM (servidor de demostración). El chofer visualiza la ruta asignada y el estado de los puntos.
- **Lanzamiento completo:** se incorpora la búsqueda del punto de recepción más cercano para el ciudadano.
- **Limitaciones y evolución:** ubicación de planta provisional, perfil OSRM vehicular y orden heurístico en demo; evolución hacia capacidad de vehículos, ventanas horarias y servidor de rutas propio.

---

## 11. Requisitos no funcionales

- **Envío inmediato y resiliencia offline:** envío inmediato de retiros/pesajes al servidor, con cola local (`IndexedDB` / `localStorage`) y sincronización posterior sin conexión.
- **Idempotencia:** clave única (`UUID` / hash) por retiro/entrega para evitar duplicar tokens ante reintentos de red.
- **Autenticación y autorización:** login real y control de permisos (RBAC/ABAC) por rol y entidad vinculada (`comuna`, `empresa`, `institución educativa` o `ciudadano`).
- **Auditoría:** registro inmutable de retiros/entregas, canjes y cambios de tasas.
- **Privacidad:** cifrado y minimización de datos personales conforme a cada fase operativa.
- **Accesibilidad y UI:** diseño adaptable a móvil (*mobile-first*) y accesible (roles ARIA, navegación por teclado).
- **Seguridad de dependencias:** librerías externas con versión fija e `integrity` (SRI), o alojadas localmente.
- **Licenciamiento:** cumplimiento de las condiciones de uso de los servicios de mapas y rutas.

---

## 12. Estado de la demo

### Implementado / actualizado para el prototipo
- Selector institucional v3 implementado en `index.html`: jefe comunal, enlace empresarial, representante educativo, administrador y chofer.
- Mapa Leaflet con los 16 puntos, niveles simulados y filtro por modalidad/sector (`comunal`, `empresarial`, `educativo`).
- Umbral unificado al $80\%$ y filtros por modalidad/sector.
- Registro de retiro/pesaje en piloto simulado con fotos obligatorias y cola local.
- Ledger SQLite y API REST piloto implementados en el repositorio; el envío desde `index.html` continúa aislado en la simulación local hasta integrar el adaptador HTTP.
- Reversos append-only, catálogos y tasas I4 versionados en archivos JSON/CSV.
- Firmware y pruebas unitarias I3 disponibles; requieren ensayos físicos para ser convertidos en datos medidos.

### Diferido al lanzamiento completo (fuera del prototipo)
- Escaneo de QR personal ciudadano (librería `html5-qrcode`), billetera individual y canje ciudadano.

### Defectos conocidos actualizados
- El piloto académico usa SQLite local y autenticación JWT de demostración; no sustituye una instalación PostgreSQL/TLS con respaldo UPS aprobada.
- Coordenadas de la **U.E.N. Filomena Antonia Palma** y del **Bulevar de Las Minas** pendientes por corregir.
- Leaflet 1.9.4 usa versión fija e integridad SRI; `html5-qrcode` no se carga en el prototipo.
- No existen mediciones RF, pesaje, compactadora, cotizaciones finales ni actas universitarias.

---

## 13. Registro de cambios

La columna **Origen** indica quién decidió el cambio según la conversación; ninguno está registrado como exigencia de la universidad.

| Cambio | Antes | Ahora | Origen |
|---|---|---|---|
| Arquitectura | Contenedor madre con compresor | Contenedor inteligente (Fase 1) sin compactación; compactadora en la planta (Fase 2) | Equipo |
| Orgánicos | Incluidos en el modelo | Fuera de alcance (fase avanzada) | Equipo |
| Valor del token | 1 token = USD 0,10 | 1 token = USD 0,01 (tasas $\times 10$) | Equipo |
| Saldos | Decimales | Enteros | Revisión de la demo |
| Canje (alcance) | Descuentos en servicios en general | Servicios públicos (comunal), beneficios comerciales (empresarial), equipos/mesas (educativo); individual en lanzamiento | Equipo / Análisis |
| Control de emisión | Sin tope | Tope mensual de emisión y de canje | Análisis |
| Demo: economía | Pestaña de calculadora | Eliminada | Equipo |
| Demo: identificación | Campo manual de cédula | Solo escaneo de QR (diferido a lanzamiento completo) | Equipo |
| Demo: entrega/retiro | Sin evidencia | Foto de báscula y de material obligatorias | Equipo |
| Hardware | ESP32, LoRaWAN y panel de 6 V | ESP32-S3 con Wi-Fi integrado, celda de carga con HX711, panel de 5 V y 200 mA | Diseño vigente del prototipo |
| Compactadora | Solo agua de red | Agua de red, más modelo circular y automatizado o semiautomatizado | Equipo |
| Puntos | Coordenadas simuladas | Coordenadas de referencia y Plus Codes | Equipo |
| Modalidades por fase | Solo ciudadano individual | **Prototipo:** Comunal, Empresarial y Educativo. **Lanzamiento completo:** se incorpora Individual con QR | Equipo |
| Emisión en piloto | Acreditación individual | Acreditación automática a comuna, empresa o institución educativa al pesar el retiro | Equipo |
| Pesaje y envío | Tres niveles con entrega QR | Piloto con báscula de plataforma y envío inmediato al servidor; niveles 2 y 3 para lanzamiento/planta | Equipo |
| Roles del prototipo | Ciudadano, operador, recolector, administrador, planta | Jefe comunal, enlace empresarial, representante educativo, administrador y chofer (ciudadano QR en lanzamiento) | Equipo |
| Demo (v3) | Billetera/QR individual | Paneles institucionales (comunal, empresarial, educativo), pesaje al retiro y saldo reconstruible | Equipo |

### Exigencias de la universidad (por completar)

| Exigencia | Sección afectada | Cambio realizado | Estado |
|---|---|---|---|
| Sin exigencias universitarias formales registradas a la fecha 29/11/2026 | Toda | Se creó el protocolo `UNI-XXX` y se conserva el estado pendiente de acta | Sin acta recibida |

---

## 14. Decisiones abiertas

- Quiénes serán los administradores (alcaldía, universidad, equipo técnico o mixtos).
- Flujo de aprobación de canjes en cada modalidad del prototipo (`comunal`, `empresarial` y `educativa`).
- Catálogo y criterios de valoración para canjes educativos (equipos, mesas, mobiliario escolar) y convenios con proveedores.
- Si el chofer o un operador independiente registra el pesaje en el piloto.
- Tecnología del backend, alojamiento y autenticación real.
- Esquema de QR firmado e identidad digital para la activación de la modalidad individual en el lanzamiento completo.
- Vencimiento de tokens y custodia del fondo de respaldo por modalidad.
- Base legal del token y convenios con alcaldías, empresas de servicios e instituciones educativas.
- Formato de mensajes, frecuencia del nodo, cobertura Wi-Fi y autenticación para el envío a la API.
- Qué datos son reales y cuáles simulados en la presentación.

---

## Anexo A. Reglas de negocio para implementación

1. **Unicidad de destino:** en el prototipo, un retiro/pesaje solo puede acreditar tokens a la entidad beneficiaria (`comuna`, `empresa` o `institución educativa`) asociada al punto seleccionado.
2. **Separación por fase:** durante el prototipo no se emiten tokens a cuentas individuales; la emisión individual con QR se habilita únicamente en el lanzamiento completo.
3. **Cálculo determinista:** $\text{tokens} = \text{round}(\text{peso\_kg} / 10 \times \text{tasa\_material} \times \text{factor\_calidad})$.
4. **No negatividad:** ningún saldo (`comunal`, `empresarial`, `educativo` o `individual`) puede quedar negativo bajo ninguna operación.
5. **Evidencia obligatoria:** cada retiro o entrega debe registrar fotos obligatorias de báscula y material.
6. **Idempotencia:** cada registro debe incluir una clave única de idempotencia para evitar duplicación de tokens ante reintentos.
7. **Validación de canje por modalidad:** el canje valida saldo disponible, tope mensual y catálogo habilitado según tipo de entidad (servicios públicos en `comunal`; beneficios comerciales en `empresarial`; equipos/mesas/mobiliario en `educativo`).
8. **Verificación en servidor:** la clave de canje debe validarse contra servidor en producción.
9. **Muestreo de auditoría:** auditoría obligatoria de $1$ de cada $10$ retiros/entregas registrados.
10. **Saldo derivado:** todo saldo se reconstruye exclusivamente desde el historial de movimientos; nunca se edita directamente.

---

## Anexo B. API mínima preparada para el piloto y lanzamiento

| Método y Endpoint | Fase | Propósito |
|---|---|---|
| `POST /api/retiros-pesaje` | Piloto | Registra retiro/pesaje con idempotencia y acredita tokens a la comuna, empresa o institución educativa |
| `GET /api/entidades/:id/estado` | Piloto | Consulta estado de recolección, alertas y saldo reconstruido de la comuna, empresa o institución |
| `GET /api/entidades/:id/movimientos` | Piloto | Obtiene historial auditado de emisiones y canjes de la entidad beneficiaria |
| `GET /api/rutas` | Piloto | Lista rutas asignadas y pendientes para administrador/chofer |
| `PATCH /api/rutas/:id/estado` | Piloto | Actualiza avance de ruta por el chofer |
| `POST /api/canjes-institucionales` | Piloto | Solicita/genera clave de canje (servicios públicos, beneficios empresariales o equipos/mesas educativos) |
| `GET /api/puntos?entidad=:id` | Piloto | Consulta puntos de recolección y niveles actuales por entidad |
| `POST /api/auth/login` | Piloto | Autenticación real con permisos por rol y entidad vinculada |
| `POST /api/entregas-individuales` | Lanzamiento | Registra entrega ciudadana mediante QR firmado y acredita billetera personal |
| `POST /api/canjes-individuales` | Lanzamiento | Valida saldo personal y genera clave de canje ciudadano |
