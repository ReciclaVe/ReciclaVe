DOSSIER TÉCNICO & PRESUPUESTARIO ACTUALIZADO (V2) **Proyecto: Sistema de Reciclaje con Contenedor Madre Inteligente y Compactadora Hidráulica** 

> **Nota I5 — Corrección de reconciliación:** Las tablas originales siguientes contienen referencias estimadas y una corrección aritmética debe prevalecer. No son cotizaciones ni mediciones. Las sumas indicadas se auditan contra los componentes de la misma sección.

> **Actualización de arquitectura (29 nov 2026):** El Prototipo A usará el Wi-Fi integrado del ESP32-S3; el módulo LoRa SX1262 y los totales de esta versión que lo incluyen son referencias anteriores, no partidas aprobadas para compra. El BOM vigente debe consultarse en `iot/bom-candidates.csv`; el costo actualizado queda pendiente de cotización.

# **1. Descripción General del Proyecto** 

El proyecto consta de **dos prototipos independientes** que se desarrollan y presupuestan por separado, complementados por un conjunto de insumos de taller, herramientas de soldadura y perfilería de tornillería/tornillería varia: 

- **Prototipo A — Contenedor Madre (sensado y pesaje):** Contenedor inteligente donde se depositan los residuos. Detecta nivel de llenado mediante sensor ultrasónico waterproof, mide el peso acumulado mediante celda de carga de 10 kg con transmisor HX711, procesa la información con un microcontrolador ESP32-S3 y transmite por LoRa SX1262. Cuenta con sistema de alimentación autónomo respaldado por batería Li-ion (18650), portapila dedicado, gestor de carga TP4056 y panel solar. 

- **Prototipo B — Compactadora Hidráulica:** Maquinaria orientada a la reducción volumétrica de la basura recolectada. Posee una estructura metálica reforzada, cilindro hidráulico de doble efecto, válvula de mando manual 4/3, circuito de tuberías y accionamiento mecánico manual. 

- **Insumos de Soldadura, Herramientas y Tornillería (Adicionales):** Herramientas para ensamblaje electrónico (cautín, estaño, flux) y presupuesto asignado para elementos de fijación (tornillos, tuercas, arandelas, separadores y herrajes varios). 

**Nota de actualización (v2):** Se han incorporado formalmente los nuevos requerimientos de hardware (Celda de carga 10 kg + HX711, Portapila, Batería Li-ion), kit de soldadura electrónica (cautín, flux, estaño) y la partida presupuestaria estimada de $150 USD para tornillería y elementos de ajuste mecánico. 

# **2. Especificaciones Dimensionales** 

## **2.1 Prototipo A — Contenedor Madre** 

|**Elemento**|**Dimensión Sugerida**|**Notas y Montaje**|
|---|---|---|
|**Contenedor**|Ø 25–30 cm × 40–50 cm alto|Geometría cilíndrica o cuadrada, boca abierta superior.|
|**Sensor Ultrasónico**|Montado en tapa interior|Apuntando verticalmente al fondo para medir nivel de residuos.|
|**Sistema de Pesaje**|Base inferior o estructura flotante|Celda de carga 10 kg + módulo amplificador HX711.|
|**Electrónica & Batería**|Caja estanca IP65/IP67 adosada|Alberga ESP32-S3 + LoRa + TP4056 + Portapila con Batería Li-ion.|
|**Panel Solar**|Montado en tapa o soporte lateral|Orientación superior, especificación 5 V 200 mA.|



## **2.2 Prototipo B — Compactadora Hidráulica** 

|**Elemento**|**Dimensión Sugerida**|**Notas de Fabricación**|
|---|---|---|
|**Contenedor de**<br>**compactación**|Ø 25 cm (o lado 25 cm) × 50 cm alto|Cilíndrico o cuadrado de alta resistencia estructural.|
|**Placa de compactación**|Ø 12–15 cm|Disco/placa con holgura perimetral para evitar<br>atascamiento.|
|**Carrera útil del cilindro**|30–40 cm|Garantiza ciclo completo de compactación visible.|



Página 1 de 5 

Proyecto: Reciclaje Inteligente & Compactadora (v2) 

|**Elemento**|**Dimensión Sugerida**|**Notas de Fabricación**|
|---|---|---|
|**Dimensiones totales**|0,6 m ancho × 0,6 m fondo × 1,0–1,2 m<br>alto|Incluye elevación y soporte del cilindro hidráulico.|
|**Referencia de laboratorio**|Ø 20 cm × 42 cm, disco Ø 10 cm|Prototipo escalado ligeramente mayor para<br>demostraciones.|



# **3. PROTOTIPO A — Contenedor Madre (Electrónica y Sensado)** 

## **3.1 Componentes Principales (Actualizado)** 

|**#**|**Componente / Módulo**|**P. Ud.**<br>**(USD)**|**Cant.**|**Total**<br>**(USD)**|**Sustituto / Posible Repuesto**|
|---|---|---|---|---|---|
|1|Rollo filamento PETG 1 kg (carcasas)|20,00|1|20,00|PETG otra marca (Sunlu, eSun, Prusament) o<br>PLA+|
|2|Módulo RF LoRa SX1262 + antena 10<br>km|19,32|1|19,32|SX1276/RFM95W, E22-900M22S o Ra-02<br>(868/915 MHz)|
|3|Módulo ESP32-S3 WROOM N16R8<br>dual core WiFi|12,50|1|12,50|ESP32-S3 N8R8, ESP32-WROOM-32E o<br>DevKitC ESP32-S3|
|4|TP4056A SMD chip driver cargador|11,76|1|11,76|TP4056 SOP-8, MCP73831, IP2312 o módulo<br>TP4056 c/ DW01A|
|5|Lámina baquelita PCV 9×15 PCB|11,74|1|11,74|PCB perforada 9×15, FR4 9×15 o protoboard<br>recortable|
|6|CI FS8205A|10,78|1|10,78|FS8205, AO8810 o par de MOSFET N (2×<br>AO3400)|
|7|Sensor ultrasonido waterproof JSN-<br>SR04|9,50|1|9,50|JSN-SR04T, AJ-SR04M o HC-SR04 + carcasa<br>impermeable|
|8|Mini panel solar 5 V 200 mA<br>CNC100×70-5|11,46|1|11,46|Panel 5 V 200–250 mA (5V 1W) o 6 V c/<br>regulador|
|9|Diodo Schottky 1N5819 1A 40V (pack<br>10)|2,50|1 pk|2,50|1N5817, 1N5822, SS14 o SB140|
|10|Módulo de carga baterías litio TP4056|2,20|1|2,20|TP4056 con protección DW01A, sin protección<br>o MCP73831|
|11|Celda de carga 10 kg + Módulo HX711<br>(ADC 24-bit)|12,00|1|12,00|Celda de carga 5 kg / 20 kg + HX711 /<br>ADS1232|
|12|Batería de Litio Li-ion (18650 /<br>recargable)|6,50|1|6,50|Batería Li-ion 3.7V 2600–3500 mAh / LiPo<br>3.7V|
|13|Portapilas / Soporte para batería Li-ion<br>(18650)|3,00|1|3,00|Base porta batería con cables / socket PCB|
|**SUB**|**TOTAL PROTOTIPO A (PRINCIPAL)**|||**133,26 USD**||



Página 2 de 5 

Proyecto: Reciclaje Inteligente & Compactadora (v2) 

**3.2 Repuestos Recomendados — Prototipo A** 

|**#**|**Componente**|**P. Ud.**<br>**(USD)**|**Cant.**<br>**Rep.**|**Total**<br>**(USD)**|**Motivo de Reserva**|
|---|---|---|---|---|---|
|1|Rollo filamento PETG 1 kg|20,00|1 rollo|20,00|Se consume en la impresión de carcasas|
|2|Módulo SX1262 LoRa +<br>antena|19,32|1 ud|19,32|Crítico y delicado frente a descargas<br>electrostáticas|
|3|Módulo ESP32-S3 WROOM<br>N16R8|12,50|1 ud|12,50|Cerebro del sistema; un fallo inmoviliza el<br>prototipo|
|4|TP4056A SMD chip cargador|11,76|1 ud|11,76|Componente SMD susceptible a estrés térmico<br>en soldadura|
|5|Lámina baquelita PCV 9×15|11,74|1 ud|11,74|Riesgo de daño en pistas al taladrar/retocar|
|6|CI FS8205A|10,78|2 uds|21,56|Suelen requerirse en pares para protección de<br>batería|
|7|Sensor ultrasónico JSN-SR04|9,50|1 ud|9,50|Elemento expuesto a ambiente, humedad y<br>golpes|
|8|Mini panel solar 5 V 200 mA|11,46|1 ud|11,46|Frágil ante impactos mecánicos|
|9|Diodos 1N5819 (pack 10)|2,50|0 packs|0,00|El pack principal de 10 cubre holgadamente<br>repuestos|
|10|Módulo carga TP4056|2,20|1 ud|2,20|Económico; permite sustituir al chip SMD si se<br>adapta|
|11|Módulo HX711 extra (o celda)|4,00|1 ud|4,00|Reserva por sobrecargas mecánicas o falla del<br>ADC|
|**SUB**|**TOTAL REPUESTOS PROTOTIP**|**O A**||**124,04 USD**||
|**TOT**|**AL PROTOTIPO A (PRINCIPAL +**|**REPUESTOS)**||**≈ 257,30 USD**||



# **4. Herramientas de Soldadura y Consumibles Electrónicos** 

Partida orientada al ensamble de placas, interconexiones del ESP32-S3, sensores, celda de carga y cableado del prototipo A. 

|**#**|**Herramienta / Insumo**|**P. Ud.**<br>**(USD)**|**Cant.**|**Total**<br>**(USD)**|**Observaciones**|
|---|---|---|---|---|---|
|1|Cautín de soldar de temperatura regulable<br>(40W–60W)|15,00|1 ud|15,00|Con puntas intercambiables para trabajo<br>SMD/Through-hole.|
|2|Carrete de estaño para soldadura electrónica<br>(60/40 o Lead-Free)|8,00|1 ud|8,00|Hilo fino con núcleo de resina.|
|3|Fundente / Flux para soldadura (pasta o<br>jeringa)|5,00|1 ud|5,00|Facilita soldadura SMD y retocado de<br>integrados.|
|4|Malla desoldadora / Extractor de estaño|4,00|1 ud|4,00|Limpieza de excesos de soldadura y<br>corrección de puentes.|
|**TOT**|**AL HERRAMIENTAS Y CONSUMIBLES DE SO**|**LDADURA**||**32,00 USD**||



Página 3 de 5 

Proyecto: Reciclaje Inteligente & Compactadora (v2) 

# **5. PROTOTIPO B — Compactadora (Mecánica / Hidráulica)** 

## **5.1 Opción Económica — Estructura en Acero A36** 

|**#**<br>**Componente / Servicio**|**Coste Est.**<br>**(USD)**|**Repuesto**<br>**Rec.**|**Coste Rep.**<br>**(USD)**|**Motivo / Observación**|
|---|---|---|---|---|
|1<br>Mano de obra (soldadura y<br>montaje, 8–15 h)|80 – 200|N/A|0|Servicio de corte, ajuste y soldadura<br>estructural.|
|2<br>Tuberías, racores y válvulas bola<br>(inox 304/316)|60 – 120|1 juego + 1<br>válvula|25 – 60|Roscas y sellos propensos a<br>deformación en desmontaje.|
|3<br>Válvula manual 4/3 (tipo ZS-118)|20 – 55|1 ud|20 – 55|Válvula central de control de flujo<br>manual.|
|4<br>Cilindro hidráulico doble efecto (40<br>mm, 200–300 mm)|45 – 150|1 ud o kit<br>sellos|15 – 150|Desgaste periódico de los retenes<br>internos por fricción.|
|5<br>Acero A36 (planchas y perfiles, 15–<br>25 kg)|20 – 50|2–3 kg extra|3 – 12|Refuerzo de uniones o reparación de<br>platinas.|
|6<br>Pintura anticorrosiva / epóxica|10 – 20|1 bote extra|10 – 20|Protección ambiental y retoque final<br>de presentación.|
|**Subtotales B (Acero A36)**|**235 – 595**<br>**USD**|**—**|**73 – 297**<br>**USD**||
|**TOTAL PROTOTIPO B (A36 CON REPUESTOS)**||**308 – 892**|**USD**|
|**.2 Opción Duradera — Estruc**|**tura en Acer**<br>**Coste Est**|**o Inoxidable**<br>**Reuesto**|**304/316**<br>**Coste Re**||
|**#**<br>**Componente / Servicio**|**.**<br>**(USD)**|**p**<br>**Rec.**|**p.**<br>**(USD)**|**Motivo / Observación**|
|1<br>Mano de obra (soldadura TIG<br>especializada)|120 – 300|N/A|0|Mano de obra técnica en soldadura<br>TIG e inoxidable.|
|2<br>Tuberías, racores y válvulas de<br>bola|60 – 120|1 juego + 1<br>válvula|25 – 60|Prevención de fugas en uniones de<br>alta presión.|
|3<br>Válvula manual 4/3|20 – 55|1 ud|20 – 55|Componente clave de maniobra.|
|4<br>Cilindro hidráulico doble efecto|45 – 150|1 ud o kit<br>sellos|15 – 150|Mantenimiento preventivo de<br>estanqueidad.|
|5<br>Acero inoxidable 304 (15–25 kg)|45 – 80|2–3 kg extra|3 – 12|Estructura resistente a la corrosión<br>extrema.|
|**Subtotales B (Acero Inox)**|**290 – 705**<br>**USD**|**—**|**63 – 277**<br>**USD**||
|**TOTAL PROTOTIPO B (INOX 304 CON REPUESTOS)**||**353 – 982**|**USD**|



## **5.2 Opción Duradera — Estructura en Acero Inoxidable 304/316** 

# **6. Presupuesto Adicional — Tornillería y Elementos de Sujeción** 

Fondo de reserva asignado específicamente para la compra de elementos de ensamble, uniones mecánicas y montaje estanco. 

Página 4 de 5 

Proyecto: Reciclaje Inteligente & Compactadora (v2) 

|**Categoría**|**Descripción de Insumos**|**Monto**<br>**Asignado**|
|---|---|---|
|||**(USD)**|
|**Tornillería &**<br>**Hardware Genérico**|Tornillos métricos (M3, M4, M6, M8), tuercas autoblocantes, arandelas planas y de<br>presión, espárragos roscados, separadores de latón/PCB, abrazaderas, remaches y<br>soportes de montaje.|**150,00 USD**|



# **7. Presupuesto Consolidado del Proyecto Completo (v2)** 

## **7.1 Resumen por Sección** 

|**Sección / Prototipo**|**Coste Principal**|**Repuestos / Insumos**|**Total Estimado**|
|---|---|---|---|
||**(USD)**|**(USD)**|**(USD)**|
|**Prototipo A — Contenedor Madre (Sensado +**<br>**Pesaje)**|133,26|124,04|**≈ 257,30**|
|**Herramientas y Soldadura**|32,00|0,00|**32,00**|
|**Tornillería y Elementos de Sujeción**|150,00|0,00|**150,00**|
|**Prototipo B — Compactadora (Acero A36)**|235 – 595|73 – 297|**308 – 892**|
|**Prototipo B — Compactadora (Acero Inox 304)**|290 – 705|63 – 277|**≈ 353 – 982**|



## **7.2 Presupuesto Gran Total Consolidado (A + Soldadura + Tornillería + B)** 

|**Configuración Combinada Completa**|**Total Principal**<br>**(USD)**|**Total Repuestos /**<br>**Adicionales (USD)**|**TOTAL GENERAL**<br>**PROYECTO (USD)**|
|---|---|---|---|
|**A + Soldadura + Tornillería + B (Acero**<br>**A36)**|550,26 – 910,26|197,04 – 421,04|**747,30 – 1.331,30**|
|**A + Soldadura + Tornillería + B (Acero**<br>**Inox 304)**|605,26 – 1.020,26|187,04 – 401,04|**792,30 – 1.421,30**|



**Nota de balance presupuestario:** La suma directa de celda/HX711 (12,00), batería Li-ion (6,50), portapila (3,00), soldadura (32,00) y tornillería (150,00) es **203,50 USD**; incluye 207,50 USD si se añade el módulo/repuesto HX711 de 4,00 USD. Estas cifras son estimaciones y aún requieren cotizaciones locales. El presupuesto no incluye todavía báscula de plataforma, gateway LoRaWAN ni UPS.

# **8. Recomendaciones Finales** 

1. **Calibración Celda de Carga:** Integrar la celda de carga de 10 kg con el módulo HX711 utilizando calibración previa por software en el ESP32-S3 para compensar el tara estructural del contenedor. 

2. **Gestión Térmica en Soldadura:** Utilizar el flux y cautín de temperatura regulable especialmente al soldar el chip SMD TP4056A o el módulo LoRa SX1262 para prevenir daños por sobrecalentamiento. 

3. **Reserva de Tornillería ($150):** Se recomienda adquirir un kit organizado de tornillería acero inoxidable M3–M8 (tornillos allen, tuercas de seguridad nylon y arandelas) que sirva tanto para la caja electrónica estanca como para las uniones estructurales del Prototipo B. 

4. **Autonomía Energética:** La combinación de la batería Li-ion (18650), el portapila y el panel solar de 5V 200mA asegura un ciclo de operación continuo de sensado y transmisión LoRa en exteriores. 

Página 5 de 5 

Proyecto: Reciclaje Inteligente & Compactadora (v2) 

