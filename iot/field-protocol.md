# Protocolo de prueba de campo I3

## Antes del Dia 1

- Aprobar acta con I5.
- Instalar el nodo en un solo punto autorizado.
- Registrar coordenadas, altura util H, nombre oficial y entidad.
- Calibrar la celda de 10 kg y verificar la bascula Piloto contra pesas certificadas.
- Confirmar requisitos Sencamer aplicables a la bascula y cobertura Wi-Fi/conectividad de extremo a extremo desde el punto hasta la API. No se requiere radio ni gateway LoRa para este prototipo.

## Mediciones obligatorias

Realizar durante al menos 168 horas continuas:

| Medicion | Metodo | Criterio inicial |
|---|---|---|
| Nivel | Cinta calibrada en 3 puntos, manana, mediodia y cierre | Error medio documentado; objetivo inicial +/-2% de ocupacion |
| Apertura de tapa | Apertura/retiro controlado | 100% de lecturas con tapa abierta descartadas |
| Alertas | Cruzar/alcanzar 80% con distancia y altura calibradas | Disparo en ocupacion_pct >= 80 |
| Celda interna | Comparar contra bascula de referencia al vaciar | +/-5% o +/-0.25 kg |
| Wi-Fi y API | Registrar RSSI, intentos, respuestas HTTP, latencia y cortes | Entregas exitosas y disponibilidad registradas por punto |
| Energia | Bateria, carga solar y fallos | Horas sin sol y eventos observados |
| Pesaje Piloto | Pesa patron conocida y fotos obligatorias | Cero verificado antes de ruta |

## Evidencia y finalizacion

Guardar archivos CSV con fecha UTC, punto, medicion manual, medicion automatica, bateria, RSSI Wi-Fi, resultado HTTP, latencia y observaciones. No acreditar tokens desde peso_acumulado_kg.
