# **Sistema Inteligente de Gestión y Valorización de Residuos para la Gran Caracas** 

## Documento del proyecto 

Postulación a Innova Ciudad – Ciudades inteligentes (Plataforma Innova Venezuela, Mincyt) Equipo del proyecto · Noviembre de 2026 

## **1. Resumen ejecutivo** 

Proponemos una red de contenedores inteligentes con sensores IoT, una planta que separa y compacta por material, una plataforma de datos y un sistema de tokens que incentiva la separación en origen, con inclusión formal de comunas y recolectores. El proyecto arranca con un piloto de 16 puntos en San Antonio de los Altos (estado Miranda) y escala por etapas a la Gran Caracas. Las cifras económicas y de impacto son estimaciones del equipo, construidas con referencias regionales, y se validarán en el piloto. 

|**Aspecto**|**Descripción**|
|---|---|
|Problema|La basura de la Gran Caracas llega casi toda a un relleno, con recolección irregular, rutas<br>sin datos y material valioso perdido.|
|Solución|Contenedores inteligentes (Fase 1), planta de separación y compactación por material<br>(Fase 2), plataforma digital y tokens.|
|Inicio|San Antonio de los Altos: 4 sectores y 16 puntos de recolección.|
|Resultados esperados del piloto<br>(estimación)|35–98 t/mes de residuos secos desviados y 29–40 empleos directos.|
|Apoyo solicitado|Piloto medido: nodo sensor, pesaje, compactadora a escala, mediciones en sitio y<br>capacitación (monto por cotizar).|
|Estado|Diseño, modelo económico y reglas de tokens definidos; sensor, compactadora y pesaje<br>en etapa de validación.|



## **2. Contexto y problema** 

Las cifras provienen de fuentes de años distintos y se actualizarán con datos de las alcaldías. 

- **Volumen:** estimaciones de 4.000 a 5.000 toneladas diarias de residuos en Caracas (fuentes de 2008 en adelante). A escala nacional, un informe de la asociación civil Por la Caracas Posible señala 18.600 t/día con menos del 18 % reciclado. 

- **Disposición final:** el relleno La Bonanza, vía Charallave, es el principal sitio de disposición; en 2018 sus tarifas aumentaron de forma notable. 

- **Recolección:** reportes de prensa describen camiones paralizados por falta de repuestos y, en 2020, una sola unidad compactadora para tres parroquias del municipio Libertador. 

- **Municipio Sucre (2014):** entre 1.100 y 1.200 t diarias recogidas y llevadas a La Bonanza. 

Sistema Inteligente de Gestión y Valorización de Residuos – Gran Caracas 

Página 1 

- **Reciclaje:** recicladores venezolanos señalan altos costos logísticos y la necesidad de lotes de al menos 5 t para que la operación sea rentable (2024). 

## **3. Descripción de la solución** 

|**Componente**|**Descripción**|
|---|---|
|Fase 1: contenedores<br>inteligentes|Contenedores en puntos de recolección con sensor ultrasónico, panel solar y ESP32-S3 que envía telemetría por Wi-Fi a la API; sin LoRa ni compactación. Alertan al 80 % de llenado.|
|Fase 2: planta de reciclaje|Separa los desechos y los compacta por línea de material; por ejemplo, una línea de vidrio<br>con su sistema de separación y su compactadora.|
|Compactadora hidráulica|Funciona con agua de red y control manual de válvulas, con circuito de drenaje y circuito<br>separado de lixiviados. Esquema conceptual definido; dimensionamiento y seguridad en<br>validación.|
|Plataforma digital|Nivel de llenado, rutas, pesaje, trazabilidad por material y registro de tokens. Opera sin<br>conexión y sincroniza después.|
|Tokens|Créditos internos no transferibles (1 token = USD 0,01), canjeables por descuentos en<br>servicios.|
|Inclusión social|Comunas, recolectores independientes y personal municipal con registro formal, equipo de<br>protección y capacitación.|
|Fuera de alcance inicial|Residuos orgánicos (compostaje y biogás, fase avanzada).|





_Figura 1. Esquema ilustrativo del contenedor inteligente: panel solar, antena Wi-Fi integrada del ESP32, sensor ultrasónico JSN-SR04T y caja electrónica estanca._

La compactadora de la planta se validará con ensayos de presión, caudal, fuerza y relación de compactación por material, y contará con parada de emergencia, enclavamiento de acceso y bloqueo mecánico de mantenimiento, con revisión de un ingeniero colegiado. 

Sistema Inteligente de Gestión y Valorización de Residuos – Gran Caracas 

Página 2 

## **4. Zona piloto: San Antonio de los Altos** 

|**Sector**|**Puntos de recolección propuestos**|
|---|---|
|Figueroa (urbana)|Consultorio Popular sector 26; U.E.N. Bolivariana Filomena Antonia Palma de Castro; I.U.J. Dr.<br>Federico Rivero Palacios (km 8); cancha de Figueroa|
|Las Minas (comercial)|Bulevar de Las Minas; C.C. Guaicaipuro Las Américas; parque de bolsillo en la recta de Las<br>Minas; E.B.D.N. Los Salias|
|La Morita|C.C. La Morita; Plaza La Morita; parque infantil La Morita; Colegio Walter Dei|
|El Faro|C.C. El Faro; Multicentro Empresarial Aduan; redoma de Rosalito; parque Las Charotas|



## **5. Alineación con ciudades inteligentes** 

Innova Venezuela es la plataforma de Mincyt lanzada en octubre de 2026 para proyectos de utilidad pública. Innova Ciudad (3 y 4 de diciembre, Galería de Arte Nacional) trata ciudades inteligentes y servicios públicos. 

|**Eje**|**Aporte del proyecto**|
|---|---|
|Sensores y datos en tiempo real|Nivel de llenado de cada contenedor y alertas de recolección|
|Optimización de servicios|Rutas según llenado real y menos viajes en vacío (a medir en el piloto)|
|Participación ciudadana|Tokens y registro digital de entregas por cédula o QR|
|Trazabilidad y transparencia|Registro por material, peso y punto; indicadores públicos|
|Resiliencia|Sensores solares y plataforma que funciona sin internet|
|Economía circular|Materias primas secundarias vendidas, con transformación posterior|
|Inclusión|Formalización de comunas y recolectores|



## **6. Estrategia de escalamiento** 

La proyección es lineal a partir de los resultados estimados del piloto. San Antonio de los Altos es un municipio periurbano y la densidad de Caracas será distinta, por lo que las cifras se recalcularán con datos medidos. La delimitación de la Gran Caracas (Distrito Capital y municipios metropolitanos de Miranda) y el acuerdo entre alcaldías se definirán en la etapa de expansión. 

|**Etapa**|**Puntos**|**Residuos secos**<br>**desviados**<br>**(t/mes)**|**Ingreso por**<br>**materiales**<br>**(USD/mes)**|**Ahorro estatal**<br>**(USD/mes)**|**Empleos**<br>**directos (tope**<br>**lineal)**|
|---|---|---|---|---|---|
|Piloto San Antonio de los Altos|16|35–98|6.700–44.900|1.900–5.300|29–40|
|Expansión 1|100|220–610|42.000–280.000|12.000–33.000|180–250|
|Expansión 2|300|660–1.830|126.000–840.000|36.000–99.000|540–750|
|Gran Caracas|1.000|2.190–6.090|420.000–2.800.000|119.000–331.00<br>0|1.800–2.500|



A 1.000 puntos, el flujo equivaldría a entre 1,5 % y 5 % de los residuos de Caracas (con 4.000–5.000 t/día). El empleo real probablemente sea menor por economías de escala. 

## **7. Modelo económico** 

**Piloto (estimación del equipo):** costo operativo de USD 45.000/mes (rango 26.000–68.000) y capital básico de USD 350.000–600.000. Cifras en USD por mes. 

Sistema Inteligente de Gestión y Valorización de Residuos – Gran Caracas 

Página 3 

|**Escenario**|**Ingreso por**|**Costo de tokens**|**Resultado (costo**|**Resultado (costo**|
|---|---|---|---|---|
||**materiales**||**operativo 45.000)**|**operativo 26.000)**|
|Conservador|6.700|1.700|−39.900|−20.900|
|Intermedio|21.900|3.300|−26.400|−7.400|
|Favorable|44.900|4.900|−5.000|+14.000|



- **Conclusión:** una planta municipal no se sostiene solo con la venta de materiales y requiere un contrato de servicio. El costo operativo del piloto equivale a USD 460–1.280 por tonelada, por lo que la planta se dimensionará al flujo medido. 

- **Meta de costo operativo** por tonelada manejada para no depender de subsidio (ingreso menos tokens): unos USD 145, 275 y 410 en los escenarios conservador, intermedio y favorable. La referencia regional de recolectar y disponer es de unos USD 54 por tonelada (BID, 2015). 

- **Ahorro estatal:** cada tonelada desviada evita unos USD 54,4 de recolección y disposición con costos regionales promedio (datos de 2015, no venezolanos). El costo de tokens es de USD 48–50 por tonelada; si lo asume la alcaldía, el programa queda cerca del equilibrio, sin contar el ahorro de transporte por compactación. Se solicitarán al municipio sus costos reales. 

- **Procesamiento futuro:** un reciclador venezolano reportó en 2024 polipropileno triturado a USD 0,60–0,80/kg y peletizado a USD 1,20–1,50/kg, es decir, USD 400–900 más por tonelada. Con el flujo intermedio de PE/PP del piloto (15,6 t/mes) serían unos USD 10.000/mes brutos, antes de energía, equipos y rechazo. Los precios de planificación del proyecto (PE/PP USD 250–600/t) son conservadores frente a esa referencia. El sobreprecio por material compactado se cotizará con compradores. 

- **Moneda e inflación:** el BCV reportó 6,2 % de inflación en octubre de 2026, la más baja del año; se presupuesta en USD con revisión mensual. 

## **8. Sistema de tokens** 

|**Material**|**Tokens por 10 kg limpios**|**Equivalente (USD)**|
|---|---|---|
|Aluminio|120–200|1,20–2,00|
|Plásticos (PET, PE, PP)|50–100|0,50–1,00|
|Metales ferrosos|20–40|0,20–0,40|
|Papel y cartón|20–35|0,20–0,35|
|Vidrio|5–15|0,05–0,15|



- **Pago:** unos USD 0,05 por kilo en promedio. El material contaminado recibe 50 % menos o se rechaza. 

- **Modalidades:** token civil (ciudadanos, comunas y recolectores) y token empresarial (comercios, industrias y compradores). 

- **Reglas:** tope mensual de emisión (10–12 % de los ingresos), crédito interno no transferible, pesaje con báscula calibrada y auditoría de 1 de cada 10 entregas. 

- **Canje:** primero contra la tasa municipal de aseo, que administra la alcaldía; después electricidad y agua, sujetos a convenios con las empresas de servicios. 

- **Pesaje:** nivel 1, báscula electrónica de plataforma con operador y teléfono; nivel 2, plataforma con celdas de carga y ESP32 integrada a la plataforma; nivel 3, báscula de planta. Se cotizará con tres proveedores. 

## **9. Impacto social** 

|**Rol**|**Puestos en el piloto (estimación)**|
|---|---|
|Operadores de puntos de recepción|16|



Sistema Inteligente de Gestión y Valorización de Residuos – Gran Caracas 

Página 4 

|**Rol**|**Puestos en el piloto (estimación)**|
|---|---|
|Recolección y transporte|4–6|
|Clasificación en planta|4–10|
|Compactadora y mantenimiento|2–3|
|Supervisión|1–2|
|Plataforma, pesaje y tokens|2–3|
|**Total**|**29–40**|



- Nómina estimada del piloto: USD 5.200–14.000 al mes; capacitación inicial de 580–800 horas. 

- Un recolector que entrega 50 kg/día durante 22 días recibe unos USD 55/mes en tokens; su ingreso formal proviene de la remuneración. 

- La Ley de Gestión Integral de la Basura (Gaceta Extraordinaria 6.017, 30/12/2010) define al reciclador independiente, base para su formalización. 

- Se medirán población atendida, comunas beneficiadas y recolectores incorporados. 

## **10. Antecedentes regionales** 

Los antecedentes más cercanos canjean materiales por puntos o alimentos y pagan por tonelada a recicladores. 

|**Caso**|**Dato**|
|---|---|
|Curitiba, Brasil: Câmbio Verde|En 2024: 2.496 t de reciclables, 54.024 familias y 103 puntos de canje|
|Ciudad de México: Mercado de<br>Trueque|Entrega pesada por personal y puntos canjeables, desde 2012|
|Colombia: tarifa de aprovechamiento|Pago por tonelada a recicladores desde 2016; cerca de 16 % de residuos reciclados<br>gracias a ellos; en Bogotá hubo retrasos de pago e ingresos 35 % bajo el mínimo|
|Brasil, sector informal|En 2008, 92 % del aluminio y 80 % del cartón reciclados por recicladores informales|
|América Latina|Reciclaje formal del 4,5 % (Banco Mundial)|



## **11. Aliados y compradores potenciales** 

|**Tipo**|**Actores identificados**|
|---|---|
|Servicio público|Alcaldías de la Gran Caracas|
|Compradores industriales|Smurfit Cartones de Venezuela, Repaveca, Reinca, Recuperadora Los Arcángeles,<br>Ecoplast (citados como activos en recolección de papel, cartón y plástico)|
|Recuperación y logística|Multirecicla|
|Metales y fibra secundaria|Corpoez (Decreto 4.445 de 2021)|
|Generadores comerciales del piloto|C.C. Guaicaipuro Las Américas, C.C. La Morita, C.C. El Faro, Multicentro Empresarial<br>Aduan|
|Economía circular|Coninverde (Conindustria), directorio de empresas de reciclaje de Venezuela (2020)|



Se solicitarán cartas de aval a alcaldías y comunas y cartas de intención a compradores. 

## **12. Riesgos y mitigación** 

|**Riesgo**|**Mitigación**|
|---|---|
|Decreto 4.445 (2021): metales y fibra secundaria de papel y cartón|Verificar su vigencia en 2026 y acordar a Corpoez|
|declarados estratégicos, con Corpoez a cargo de su<br>comercialización|como canal|



Sistema Inteligente de Gestión y Valorización de Residuos – Gran Caracas 

Página 5 

|**Riesgo**|**Mitigación**|
|---|---|
|Retrasos de pago municipal|Contrato con plazos, anticipos y garantías|
|Descuentos en servicios públicos sin base legal|Piloto con la tasa de aseo; convenios después|
|Compactadora sin validar|Ensayos, bloqueos y enclavamientos, y revisión de un<br>ingeniero colegiado|
|Falta de agua o electricidad|Medición de presión y caudal; respaldo energético|
|Precio del material reciclado y compradores|Cartas de intención y precios cotizados|
|Flujo pequeño y logística cara|Compactar y acumular lotes de 5 t o más|
|Coordinación entre alcaldías|Convenio o mancomunidad para escalar|



## **13. Marco normativo, normas y certificaciones previstas** 

Son metas del proyecto; no se declara ninguna certificación como obtenida. 

|**Elemento**|**Descripción**|**Uso en el proyecto**|
|---|---|---|
|ISO 59020|Economía circular: medición y evaluación de la<br>circularidad|Indicadores de material desviado,<br>recuperado y trazado|
|ISO 15270|Guía para la recuperación y el reciclaje de residuos<br>plásticos|Diseño de líneas de PET, PE y PP y<br>calidad ante compradores|
|Coninverde|Plataforma Venezolana de Economía Circular,<br>impulsada por Conindustria con respaldo de la Unión<br>Europea y programas como AL-INVEST Verde|Diagnóstico, capacitación,<br>certificación y contacto con<br>compradores|
|Proyecto de Ley de Gestión<br>Integral de Residuos y<br>Desechos Sólidos|Impulsado por la Comisión Permanente de<br>Ecosocialismo de la Asamblea Nacional; regula el<br>ordenamiento territorial y las responsabilidades del<br>Estado y las comunidades desde la fuente|Posible respaldo para separación en<br>origen, comunas y recolectores|
|Ley de Gestión Integral de la<br>Basura (2010)|Define al reciclador independiente|Formalización de recolectores|
|Ley de Residuos y Desechos<br>Sólidos (2004)|Antecesora del marco actual|Contexto|
|Ley Penal del Ambiente|Sanciona daños ecológicos y disposición indebida|Manejo de lixiviados, aguas y<br>almacenamiento; permisos antes<br>del piloto|



## **14. Hoja de ruta y apoyo solicitado** 

|**Etapa**|**Contenido**|
|---|---|
|1. Piloto en San Antonio de los Altos|Nodos sensores en puntos, báscula y registro de tokens, compactadora a escala,<br>mediciones, avales y cartas de intención|
|2. Planta piloto|Línea de separación y compactación por material, dimensionada al flujo medido|
|3. Expansión metropolitana|Más alcaldías, convenios y compradores firmados|
|4. Procesamiento y orgánicos|Transformación (pellets, calcín, pulpa), compostaje y biogás|



**Uso previsto del apoyo (a cotizar):** nodo sensor prototipo, báscula de pesaje, compactadora a escala, mediciones en sitio, capacitación de operadores y cartas de intención. Como referencia interna, el escenario básico de contenedores, IoT y compactación se estimó en USD 75.000–235.000, a reemplazar por cotizaciones. 

## **15. Estado actual y plan de validación** 

Sistema Inteligente de Gestión y Valorización de Residuos – Gran Caracas 

Página 6 

|**Componente**|**Estado**|**Validación prevista**|
|---|---|---|
|Contenedor inteligente|Esquema y componentes<br>definidos|Prueba de campo de al menos 7 días frente a<br>medición manual|
|Compactadora|Esquema conceptual|Medición de presión, caudal, fuerza y compactación<br>por material; ensayo de 100 ciclos; evaluación de<br>seguridad|
|Pesaje y tokens|Reglas definidas|Prueba con báscula calibrada y auditoría de 1 de cada<br>10 entregas|
|Modelo económico|Estimaciones|Reemplazo por cotizaciones, caracterización de<br>residuos y costos municipales|
|Alianzas|Actores identificados|Cartas de aval (alcaldía y comunas) y de intención<br>(compradores)|
|Lugar del prototipo y<br>coordenadas de los puntos|Por definir|Se fijarán en la preparación del piloto|



## **16. Referencias** 

_Consultadas en noviembre de 2026; las cifras se contrastarán con los documentos originales antes de su uso formal._ 

- BID, Solid Waste Management in Latin America and the Caribbean (2015). https://publications.iadb.org/en/metadata/17014/solid-waste-management-latin-america-and-caribbean 

- Banco Mundial, What a Waste 2.0. https://issuu.com/world.bank.publications/docs/9781464813290/121 

- Prefectura de Curitiba, Câmbio Verde 2024. https://www.curitiba.pr.gov.br/noticias/populacao-de-curitiba-pode-trocar-ma terial-reciclado-por-alimentos-saudaveis-no-cambio-verde/75746 

- Expansión, Mercado de Trueque CDMX. 

https://politica.expansion.mx/cdmx/2025/02/18/mercado-de-trueque-de-cdmx-2025 

- La República, reciclaje en Colombia. https://www.larepublica.co/especiales/economia-circular-empresarial/en-colombia-se -logra-reciclar-16-de-los-residuos-4074012 

- La Nota Económica, estudio Cempre 2025. https://lanotaeconomica.com.co/movidas-empresarial/dia-mundial-del-reciclaj e-red-reciclo-gestiono-mas-de-210-000-toneladas-de-residuos-aprovechables-en-colombia-en-el-ultimo-ano/ 

- Concejo de Bogotá, pagos a recicladores (2017). https://concejodebogota.gov.co/alerta-al-esquema-de-aseo-y-aprovecha miento-en-bogota/cbogota/2017-05-30/155934.php 

- Global Recycling, recicladores informales en Brasil. https://globalrec.org/?p=10683 

- Global Recycling, reciclaje en América Latina. https://global-recycling.info/?p=8156 

- Estudio académico con datos de Fitch (2008), residuos en Caracas. 

- https://raccefyn.co/index.php/raccefyn/article/download/2455/3853/27929 

- Por la Caracas Posible, residuos en Venezuela. 

https://vlexvenezuela.com/vid/caracas-urbes-produce-desechos-399592198 

- La Patilla, municipio Sucre (2014). 

- https://lapatilla.com/2014/07/29/alcaldia-redobla-esfuerzos-para-mantener-a-sucre-limpio/ 

- La Patilla, La Bonanza y la recolección (2021). 

- https://lapatilla.com/2021/12/13/preguntas-respuestas-recoleccion-desechos-solidos-venezuela/ 

- La Patilla, Caracas (2020). 

- https://lapatilla.com/2020/10/14/caracas-en-decadencia-calles-con-pegostes-malolientes-y-llenas-de-desechos/ 

- El Diario, precios del material reciclado en Venezuela (2024). https://eldiario.com/2024/05/03/viernes-cuales-son-precios-material-reciclado-venezuela/ 

- El Diario, inflación de octubre de 2026. https://eldiario.com/2026/11/04/bcv-inflacion-de-octubre-2026/ 

- Vanguardia, empresas recolectoras en Venezuela. https://www.vanguardia.com/mundo/ola-verde/reciclar-para-ganar-ven ezuela-apuesta-por-el-reciclaje-como-forma-de-generar-ingresos-y-proteger-el-medio-ambiente-BD7500425 

- Decreto 4.445 de 2021 (vLex). https://vlexvenezuela.com/vid/decreto-n-4-445-868861766 

- teleSUR, plataforma Innova Venezuela. https://www.telesurtv.net/innova-venezuela-desarrollo-cientifico-tecnologico-nacional/ 

Sistema Inteligente de Gestión y Valorización de Residuos – Gran Caracas 

Página 7 

