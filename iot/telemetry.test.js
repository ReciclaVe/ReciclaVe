"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { median, compensatedDistance, occupation, buildTelemetry } = require("./telemetry");

test("la mediana descarta picos y ocupa exactamente 80 por ciento", () => {
  assert.equal(median([10, 12, 100, 11, 10]), 11);
  assert.equal(occupation(50, 10), 80);
  assert.equal(occupation(50, 60), 0);
});

test("la compensacion termica retorna distancia fisica", () => {
  const distance = compensatedDistance(0.001, 20);
  assert.ok(distance > 17 && distance < 18);
});

test("una tapa abierta descarta la telemetria regular", () => {
  const payload = {
    nodo_id: "NOD-SAA-001",
    punto_id: "PTO-FIG-01",
    entidad_id: "ENT-COM-FIG-01",
    timestamp: "2026-12-01T14:30:00Z",
    distancia_bruta_cm: [10, 10, 11, 10, 9],
    altura_util_cm: 50,
    peso_acumulado_kg: 4.85,
    voltaje_bateria_v: 3.92,
    temperatura_c: 24.6,
    estado_tapa: "abierta"
  };
  assert.equal(buildTelemetry(payload), null);
});

test("el payload cerrado coincide con el contrato canonico", () => {
  const payload = {
    nodo_id: "NOD-SAA-001",
    punto_id: "PTO-FIG-01",
    entidad_id: "ENT-COM-FIG-01",
    timestamp: "2026-12-01T14:30:00Z",
    distancia_bruta_cm: [10, 10, 11, 10, 9],
    altura_util_cm: 50,
    peso_acumulado_kg: 4.85,
    voltaje_bateria_v: 3.92,
    temperatura_c: 24.6,
    estado_tapa: "cerrada"
  };
  assert.deepEqual(buildTelemetry(payload), {
    nodo_id: "NOD-SAA-001",
    punto_id: "PTO-FIG-01",
    entidad_id: "ENT-COM-FIG-01",
    timestamp: "2026-12-01T14:30:00Z",
    distancia_cm: 10,
    ocupacion_pct: 80,
    peso_acumulado_kg: 4.85,
    voltaje_bateria_v: 3.92,
    temperatura_c: 24.6,
    estado_tapa: "cerrada"
  });
});
