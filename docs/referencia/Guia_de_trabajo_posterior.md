# Guía de trabajo posterior — ReciclaVe

## Propósito

Convertir la propuesta y la demo actual en un MVP medible, seguro y defendible para una presentación técnica y un piloto en San Antonio de los Altos. Esta guía ordena las decisiones y evidencias que faltan; no presupone que los prototipos ya estén construidos ni probados.

## Orden de trabajo

### 1. Unificar el alcance y corregir los documentos

- [ ] Acordar qué se presentará como MVP y qué queda para una fase futura. Mantener separados el prototipo del contenedor, la compactadora y una eventual planta de procesamiento.
- [ ] Confirmar municipio, sectores, población atendida y los 16 puntos propuestos; reemplazar coordenadas aproximadas por ubicaciones verificadas y autorizadas.
- [ ] Crear una tabla maestra de supuestos: capacidad, materiales, volumen mensual, puestos, costos, tokens y beneficios. Indicar fuente, fecha, unidad y si cada dato es medido, cotizado o estimado.
- [ ] Conciliar los escenarios económicos del [anteproyecto](Anteproyecto.md), el [documento del proyecto](../pdf/Documento_del_proyecto_Gran_Caracas.pdf) y la [ficha técnica](../Ficha_Tecnica_Venezuela_Innova_2026.docx).
- [ ] Recalcular y corregir el [presupuesto](../pdf/Presupuesto_Proyecto_Reciclaje_v2.pdf): los totales consolidados no coinciden entre el PDF y la ficha, y algunas sumas del PDF tampoco cuadran con sus subtotales.
- [x] Actualizar el README: la demo está en la raíz (`index.html`), no en `demo/index.html`.

**Salida:** documentos coherentes y un alcance MVP aprobado por el equipo.

### 2. Obtener datos de campo y respaldos

- [ ] Solicitar a la alcaldía datos de generación y recolección, rutas, frecuencias, costos reales de operación y disposición final.
- [ ] Caracterizar los residuos de los sectores propuestos: peso por material, contaminación y variación por día/temporada. Definir previamente método, muestra y responsables.
- [ ] Confirmar permisos y condiciones de instalación en cada punto; documentar responsable y coordenadas.
- [ ] Identificar quién operará los puntos, la báscula y la recolección; estimar capacitación, equipos de protección y condiciones de remuneración.
- [ ] Solicitar cartas de aval a municipio/comunas y cartas de intención, precios y requisitos de calidad a compradores potenciales.

**Salida:** línea base verificable y evidencia de que existen lugares, usuarios y posibles compradores.

### 3. Construir y medir el prototipo del contenedor

- [ ] Cerrar el diseño eléctrico y mecánico: sensor de nivel, báscula/celda de carga y capacidad adecuada, ESP32-S3 con Wi-Fi, batería, carga solar y protección ambiental.
- [ ] Verificar disponibilidad local, sustitutos, hojas técnicas, costos puestos en Venezuela y requisitos de montaje.
- [ ] Definir un protocolo de calibración y comparación con mediciones manuales antes de probarlo.
- [ ] Probar nivel y pesaje en distintas condiciones de llenado/material; registrar error, fallas, humedad, autonomía y mantenimiento.
- [ ] Medir cobertura Wi-Fi y entrega de telemetría desde el ESP32-S3 hasta la API en las ubicaciones reales.
- [ ] Ejecutar y documentar la prueba de campo de al menos 7 días propuesta en el dossier; fijar criterios de aceptación antes de iniciar.

**Salida:** prototipo funcional, esquema/BOM final, datos brutos y reporte de pruebas reproducible.

### 4. Validar la compactadora de forma segura

- [ ] Definir materiales objetivo y confirmar si el circuito utilizará agua presurizada o fluido hidráulico; aclarar compatibilidad de componentes, sellos, corrosión y drenaje.
- [ ] Con un profesional competente, cerrar presión, caudal, fuerza, diámetro y carrera del cilindro, estructura, ciclos, anclajes y límites operativos.
- [ ] Documentar análisis de riesgos, resguardos, enclavamientos, parada de emergencia, bloqueo para mantenimiento y manejo de lixiviados antes de operar.
- [ ] Revisar el diseño y los procedimientos con un ingeniero calificado; no realizar pruebas de compresión hasta completar esa revisión.
- [ ] Cuando exista autorización técnica, medir presión, caudal, fuerza y reducción volumétrica por material; registrar fugas, fallas y temperatura.
- [ ] Ejecutar los 100 ciclos de ensayo planteados en el dossier solo bajo un protocolo aprobado y condiciones seguras.

**Salida:** diseño revisado y resultados de pruebas que sustenten capacidad y seguridad.

### 5. Delimitar la demo de software y su evolución

- [ ] Separar claramente datos simulados de datos medidos en pantallas y presentaciones.
- [ ] Corregir nombres y coordenadas de los puntos contra la lista validada en campo.
- [ ] Para un piloto real, diseñar la recepción de datos de sensores, almacenamiento compartido y sincronización sin conexión; definir responsables y manejo de errores.
- [ ] Antes de usar datos personales o acreditar valor, definir autenticación, permisos por rol, protección del QR/identificador, auditoría y política de retención de datos/fotos.
- [ ] Definir y probar las reglas de pesaje, calidad, tokens, límites de emisión y canje con los aliados que correspondan.
- [ ] Mantener la demo actual como simulación hasta que exista una integración probada con hardware y servicios reales.

**Salida:** alcance técnico del software y una ruta de migración de demo a piloto, con riesgos y dependencias explícitos.

### 6. Rehacer el modelo económico con datos reales

- [ ] Dimensionar el piloto a partir del flujo medido; no asumir automáticamente una planta de 10 t/día si la captación prevista es mucho menor.
- [ ] Obtener varias cotizaciones comparables de equipos, transporte, instalación, repuestos y mantenimiento, diferenciando precio FOB y costo total local.
- [ ] Preparar presupuesto de inversión y costo mensual del piloto, con personal, logística, energía/agua, seguridad, capacitación, rechazo y mantenimiento.
- [ ] Recalcular ingresos por material usando cantidades comercializables y precios confirmados; incluir pérdidas de clasificación y procesamiento.
- [ ] Modelar por separado el costo de tokens y el ingreso por contrato de servicio municipal; documentar quién asume cada costo y bajo qué convenio.
- [ ] Elaborar escenarios conservador, base y favorable con fórmulas, fuentes, sensibilidad y fecha de actualización.

**Salida:** modelo financiero trazable y un monto solicitado respaldado por cotizaciones.

### 7. Ejecutar un piloto controlado y evaluar resultados

- [ ] Definir objetivos, indicadores, responsables, calendario, consentimiento y criterios de aceptación antes del despliegue.
- [ ] Comparar el llenado indicado por sensores con medición manual y la báscula del prototipo con una báscula de referencia calibrada.
- [ ] Medir disponibilidad del sistema, cobertura de comunicaciones, autonomía, viajes, tiempo de recolección, material recibido, rechazo y costo por tonelada.
- [ ] Auditar entregas y tokens; conservar registros de pesaje y evidencia conforme a la política de datos acordada.
- [ ] Recoger comentarios de usuarios, operadores, comunas y recolectores; registrar incidentes y acciones correctivas.
- [ ] Publicar resultados como medidos, estimados o pendientes, sin presentar proyecciones como resultados alcanzados.

**Salida:** informe del piloto con indicadores, evidencia, limitaciones y recomendación de continuar, ajustar o detener.

### 8. Preparar el dossier y el pitch final

- [ ] Actualizar la ficha técnica y el pitch con problema local documentado, solución, innovación, beneficiarios, MVP y evidencia.
- [ ] Adjuntar arquitectura, diagramas, BOM/cotizaciones, protocolos, resultados de pruebas, modelo económico y matriz de riesgos.
- [ ] Incluir cartas de aval/intención y explicar qué alianzas todavía no están formalizadas.
- [ ] Alinear cada cifra presentada con la tabla maestra de supuestos y citar la fuente y fecha.
- [ ] Revisar consistencia entre pitch, ficha, presupuesto, demo y resultados del piloto.

## Prioridades inmediatas

1. Resolver alcance y discrepancias de los documentos/presupuesto.
2. Conseguir datos municipales y validar el sitio y los puntos.
3. Definir criterios de prueba del contenedor y del sistema de pesaje.
4. Aclarar y revisar profesionalmente el diseño hidráulico antes de cualquier ensayo.
5. Dimensionar el presupuesto del piloto con cotizaciones y flujo de residuos medido.

## Referencias del repositorio

- [Demo web](../../index.html)
- [Anteproyecto](Anteproyecto.md)
- [Resumen de diapositivas](Resumen_diapositivas.md)
- [Documento del proyecto](Documento_del_proyecto_Gran_Caracas.md)
- [PDF del documento del proyecto](../pdf/Documento_del_proyecto_Gran_Caracas.pdf)
- [Ficha técnica](../Ficha_Tecnica_Venezuela_Innova_2026.docx)
- [Presupuesto en Markdown](Presupuesto_Proyecto_Reciclaje_v2.md)
- [Presupuesto en PDF](../pdf/Presupuesto_Proyecto_Reciclaje_v2.pdf)
