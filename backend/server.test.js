"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { spawn } = require("node:child_process");
const path = require("node:path");
const crypto = require("node:crypto");

const base = "http://127.0.0.1:3217";
let server;

async function request(method,url,body,token){const r=await fetch(base+url,{method,headers:{...(body?{"Content-Type":"application/json"}:{}),...(token?{Authorization:`Bearer ${token}`}:{})},body:body?JSON.stringify(body):undefined});let payload=null;try{payload=await r.json()}catch{}return{status:r.status,payload}}

test.before(async()=>{server=spawn(process.execPath,[path.join(__dirname,"seed.js")],{stdio:"ignore"});await new Promise((resolve,reject)=>{server.on("exit",code=>code===0?resolve():reject(new Error("seed fallo")))});server=spawn(process.execPath,[path.join(__dirname,"server.js")],{env:{...process.env,PORT:"3217"},stdio:"ignore"});for(let i=0;i<40;i++){try{await fetch(base+"/api/puntos");break}catch{}await new Promise(r=>setTimeout(r,50))}});

test.after(()=>{if(server?.pid)server.kill("SIGTERM")});

test("login emite JWT y rechaza credenciales",async()=>{const bad=await request("POST","/api/auth/login",{username:"admin@reciclave.local",password:"incorrecta"});assert.equal(bad.status,401);const ok=await request("POST","/api/auth/login",{username:"chofer@reciclave.local",password:"Piloto123!"});assert.equal(ok.status,200);assert.ok(ok.payload.access_token)});

test("puntos, estado y movimientos respetan autorización",async()=>{const login=await request("POST","/api/auth/login",{username:"jefe.figueroa@reciclave.local",password:"Piloto123!"});const token=login.payload.access_token;const points=await request("GET","/api/puntos?entidad=11111111-2222-4333-8444-555555555555",null,token);assert.equal(points.status,200);assert.equal(points.payload.puntos.length,2);const denied=await request("GET","/api/puntos?entidad=51111111-2222-4333-8444-555555555555",null,token);assert.equal(denied.status,403)});

test("retiro idempotente acredita una sola vez y rechaza segunda carga distinta",async()=>{const login=await request("POST","/api/auth/login",{username:"chofer@reciclave.local",password:"Piloto123!"});const token=login.payload.access_token;const body={clave_idempotencia:crypto.randomUUID(),punto_id:"a1b2c3d4-0001-4000-8000-000000000001",titular_id:"11111111-2222-4333-8444-555555555555",material:"plasticos",peso_neto_kg:40,calidad:1,timestamp_captura_local:new Date().toISOString(),fotos:{bascula:{object_key:"evidencias/test-bascula.jpg",sha256:"a".repeat(64)},material:{object_key:"evidencias/test-material.jpg",sha256:"b".repeat(64)}}};const first=await request("POST","/api/retiros-pesaje",body,token);assert.equal(first.status,201);assert.equal(first.payload.tokens_emitidos,300);const repeat=await request("POST","/api/retiros-pesaje",body,token);assert.equal(repeat.status,200);assert.equal(repeat.payload.idempotente_repetido,true);const state=await request("GET","/api/entidades/11111111-2222-4333-8444-555555555555/estado",null,(await request("POST","/api/auth/login",{username:"jefe.figueroa@reciclave.local",password:"Piloto123!"})).payload.access_token);assert.equal(state.status,200);assert.equal(state.payload.saldo_tokens,300)});

test("canje debita el ledger y los endpoints individuales quedan bloqueados",async()=>{const login=await request("POST","/api/auth/login",{username:"jefe.figueroa@reciclave.local",password:"Piloto123!"});const token=login.payload.access_token;const before=await request("GET","/api/entidades/11111111-2222-4333-8444-555555555555/estado",null,token);const first=await request("POST","/api/retiros-pesaje",{clave_idempotencia:crypto.randomUUID(),punto_id:"a1b2c3d4-0001-4000-8000-000000000001",titular_id:"11111111-2222-4333-8444-555555555555",material:"aluminio",peso_neto_kg:10,calidad:1,timestamp_captura_local:new Date().toISOString(),fotos:{bascula:{object_key:"evidencias/canje-bascula.jpg",sha256:"c".repeat(64)},material:{object_key:"evidencias/canje-material.jpg",sha256:"d".repeat(64)}}},(await request("POST","/api/auth/login",{username:"chofer@reciclave.local",password:"Piloto123!"})).payload.access_token);assert.equal(first.status,201);const redemption=await request("POST","/api/canjes-institucionales",{clave_idempotencia:crypto.randomUUID(),entidad_id:"11111111-2222-4333-8444-555555555555",catalogo_item_id:"COMUNAL-ASEO",tipo_beneficio_servicio:"Descuento en Tasa de Aseo",cantidad:50},token);assert.equal(redemption.status,201);assert.equal(redemption.payload.saldo_resultante,before.payload.saldo_tokens+160-50);const blocked=await request("POST","/api/entregas-individuales",{},token);assert.equal(blocked.status,403);assert.equal(blocked.payload.error,"PHASE_PILOT_ONLY")});

test("ingesta IoT activa alerta exactamente al 80 por ciento",async()=>{
  const login=await request("POST","/api/auth/login",{username:"admin@reciclave.local",password:"Piloto123!"});
  const token=login.payload.access_token;
  const reading=await request("POST","/api/lecturas",{nodo_id:"NOD-SAA-001",punto_id:"a1b2c3d4-0001-4000-8000-000000000001",entidad_id:"11111111-2222-4333-8444-555555555555",timestamp:new Date().toISOString(),distancia_cm:10,altura_util_cm:50,peso_acumulado_kg:4.85,voltaje_bateria_v:3.92,temperatura_c:24.6,estado_tapa:false},token);
  assert.equal(reading.status,201);
  assert.equal(reading.payload.ocupacion_pct,80);
  assert.equal(reading.payload.alerta_80_activa,true);
});

test("I4 expone configuracion versionada y papel-carton usa 28",async()=>{
  const admin=await request("POST","/api/auth/login",{username:"admin@reciclave.local",password:"Piloto123!"});
  const token=admin.payload.access_token;
  const config=await request("GET","/api/economia/configuracion",null,token);
  assert.equal(config.status,200);
  assert.equal(config.payload.rules.token_usd,0.01);
  assert.equal(config.payload.rules.audit.retiro_every,10);
  const rules=JSON.parse(require("node:fs").readFileSync("economia/rules.json","utf8"));
  const rates=JSON.parse(require("node:fs").readFileSync("economia/tasas.json","utf8"));
  assert.equal(rules.minimum_tokens,1);
  assert.equal(rates.rates.find(r=>r.material==="papel_carton").rate,28);
});

test("I4 crea reverso sin borrar el movimiento original",async()=>{
  const choferLogin=await request("POST","/api/auth/login",{username:"chofer@reciclave.local",password:"Piloto123!"});
  const choferToken=choferLogin.payload.access_token;
  const pickup=await request("POST","/api/retiros-pesaje",{clave_idempotencia:crypto.randomUUID(),punto_id:"a1b2c3d4-0001-4000-8000-000000000001",titular_id:"11111111-2222-4333-8444-555555555555",material:"vidrio",peso_neto_kg:10,calidad:1,timestamp_captura_local:new Date().toISOString(),fotos:{bascula:{object_key:"evidencias/reverse-bascula.jpg",sha256:"e".repeat(64)},material:{object_key:"evidencias/reverse-material.jpg",sha256:"f".repeat(64)}}},choferToken);
  assert.equal(pickup.status,201);
  const adminLogin=await request("POST","/api/auth/login",{username:"admin@reciclave.local",password:"Piloto123!"});
  const reversal=await request("POST","/api/movimientos/reverso",{movimiento_id:pickup.payload.movimiento_id,motivo:"Peso verificado con diferencia"},adminLogin.payload.access_token);
  assert.equal(reversal.status,201);
  assert.equal(reversal.payload.tipo,"reverso_emision");
  assert.equal(reversal.payload.movimiento_original,pickup.payload.movimiento_id);
});
