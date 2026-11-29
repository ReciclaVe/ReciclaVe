"use strict";

function median(values) {
  const valid = values.filter(Number.isFinite).sort((a, b) => a - b);
  if (!valid.length) return null;
  const middle = Math.floor(valid.length / 2);
  return valid.length % 2 ? valid[middle] : (valid[middle - 1] + valid[middle]) / 2;
}

function compensatedDistance(rawEchoSeconds, temperatureC) {
  if (!Number.isFinite(rawEchoSeconds) || rawEchoSeconds < 0) return null;
  if (!Number.isFinite(temperatureC)) return null;
  const temperatureKelvin = temperatureC + 273.15;
  const speed = 331.3 * Math.sqrt(temperatureKelvin / 273.15);
  return rawEchoSeconds * speed / 2 * 100;
}

function occupation(heightCm, distanceCm) {
  if (!Number.isFinite(heightCm) || heightCm <= 0) return null;
  if (!Number.isFinite(distanceCm) || distanceCm < 0) return null;
  return Math.round(Math.max(0, Math.min(100, ((heightCm - distanceCm) / heightCm) * 100)) * 100) / 100;
}

function buildTelemetry(payload) {
  const lidClosed = payload.estado_tapa === "cerrada";
  if (!lidClosed) return null;

  const samples = median(payload.distancia_bruta_cm);
  if (samples === null) return null;

  const occupationPct = occupation(payload.altura_util_cm, samples);
  if (occupationPct === null) return null;

  return {
    nodo_id: payload.nodo_id,
    punto_id: payload.punto_id,
    entidad_id: payload.entidad_id,
    timestamp: payload.timestamp,
    distancia_cm: Math.round(samples * 100) / 100,
    ocupacion_pct: occupationPct,
    peso_acumulado_kg: Math.max(0, Math.round(payload.peso_acumulado_kg * 100) / 100),
    voltaje_bateria_v: payload.voltaje_bateria_v,
    temperatura_c: payload.temperatura_c,
    estado_tapa: "cerrada"
  };
}

module.exports = { median, compensatedDistance, occupation, buildTelemetry };
