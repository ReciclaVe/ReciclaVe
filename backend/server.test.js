"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { spawn } = require("node:child_process");
const path = require("node:path");
const os = require("node:os");
const fs = require("node:fs");
const crypto = require("node:crypto");
const {
  validateProductionDeviceToken,
  validateProductionSeedPasswords,
} = require("./seed");

const base = "http://127.0.0.1:3217";
const testDbPath = path.join(os.tmpdir(), `reciclave-test-${process.pid}-${Date.now()}.sqlite`);
let server;

test("production seed requires unique passwords and a strong device token", () => {
  const passwords = {
    "jefe.figueroa@reciclave.local": "Jefe-Password-Unique-01",
    "enlace.empresas@reciclave.local": "Enlace-Password-Unique-02",
    "representante.educativo@reciclave.local": "Educativo-Password-Unique-03",
    "admin@reciclave.local": "Admin-Password-Unique-04",
    "chofer@reciclave.local": "Chofer-Password-Unique-05",
    "planta@reciclave.local": "Planta-Password-Unique-06",
    "ciudadano@reciclave.local": "Ciudadano-Password-Unique-07",
  };
  assert.deepEqual(
    validateProductionSeedPasswords(JSON.stringify(passwords)),
    passwords,
  );
  assert.throws(() => validateProductionSeedPasswords(""), /required/);
  assert.throws(
    () =>
      validateProductionSeedPasswords(
        JSON.stringify({
          ...passwords,
          "admin@reciclave.local": passwords["chofer@reciclave.local"],
        }),
      ),
    /unique/,
  );
  assert.throws(
    () =>
      validateProductionSeedPasswords(
        JSON.stringify({ ...passwords, extra: "Unused-Password-01" }),
      ),
    /every seed user/,
  );
  assert.throws(() => validateProductionDeviceToken("short-token"), /at least 32/);
  assert.equal(
    validateProductionDeviceToken("a-secure-seed-device-token-of-32-chars"),
    "a-secure-seed-device-token-of-32-chars",
  );
});

async function request(method,url,body,token,extraHeaders={}){const r=await fetch(base+url,{method,headers:{...(body?{"Content-Type":"application/json"}:{}),...(token?{Authorization:`Bearer ${token}`}:{}),...extraHeaders},body:body?JSON.stringify(body):undefined});let payload=null;try{payload=await r.json()}catch{}return{status:r.status,payload}}

test.before(async()=>{const env={...process.env,PORT:"3217",RECICLAVE_DB_PATH:testDbPath,DEVICE_API_KEY:"esp32_test_key_9f8a7b6c5d4e3f2a1"};server=spawn(process.execPath,[path.join(__dirname,"seed.js")],{env,stdio:"ignore"});await new Promise((resolve,reject)=>{server.on("exit",code=>code===0?resolve():reject(new Error("seed fallo")))});server=spawn(process.execPath,[path.join(__dirname,"server.js")],{env,stdio:"ignore"});for(let i=0;i<40;i++){try{await fetch(base+"/api/puntos");break}catch{}await new Promise(r=>setTimeout(r,50))}});

test.after(() => {
  if (server?.pid) {
    server.kill("SIGTERM");
  }
  try {
    if (fs.existsSync(testDbPath)) {
      fs.rmSync(testDbPath);
    }
  } catch {
    // ignore cleanup error
  }
});

test("Healthcheck /api/health responde ok y driver activo",async()=>{
  const health=await request("GET","/api/health");
  assert.equal(health.status,200);
  assert.equal(health.payload.ok,true);
  assert.equal(health.payload.driver,"sqlite");
});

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

test("Modulo 1: roles ciudadano y planta bloqueados en piloto, /api/auth/me, /api/tasas y alcance de entidad",async()=>{
  const citizen=await request("POST","/api/auth/login",{username:"ciudadano@reciclave.local",password:"Piloto123!"});
  assert.equal(citizen.status,403);
  assert.match(citizen.payload.error,/ciudadano/i);

  const planta=await request("POST","/api/auth/login",{username:"planta@reciclave.local",password:"Piloto123!"});
  assert.equal(planta.status,403);
  assert.match(planta.payload.error,/planta/i);

  const jefe=await request("POST","/api/auth/login",{username:"jefe.figueroa@reciclave.local",password:"Piloto123!"});
  assert.equal(jefe.status,200);
  const me=await request("GET","/api/auth/me",null,jefe.payload.access_token);
  assert.equal(me.status,200);
  assert.equal(me.payload.usuario.username,"jefe.figueroa@reciclave.local");

  const rates=await request("GET","/api/tasas",null,jefe.payload.access_token);
  assert.equal(rates.status,200);
  assert.ok(rates.payload.tasas.length>=5);
  assert.equal(jefe.status,200);
  assert.equal(jefe.payload.usuario.entidad_nombre,"Comuna Sector Figueroa");
  const scopedPoints=await request("GET","/api/puntos",null,jefe.payload.access_token);
  assert.equal(scopedPoints.status,200);
  assert.equal(scopedPoints.payload.puntos.length,2);
});

test("Wi-Fi IoT: dispositivo autenticado con privilegios minimos y descarte de tapa abierta",async()=>{
  const admin=await request("POST","/api/auth/login",{username:"admin@reciclave.local",password:"Piloto123!"});
  const adminToken=admin.payload.access_token;

  const created=await request("POST","/api/dispositivos-iot",{nodo_id:"NOD-WIFI-TEST-02",punto_id:"a1b2c3d4-0002-4000-8000-000000000002"},adminToken);
  assert.equal(created.status,201);
  assert.ok(created.payload.device_token.startsWith("rcv_dev_"));
  const deviceToken=created.payload.device_token;

  const okReading=await request("POST","/api/lecturas",{nodo_id:"NOD-WIFI-TEST-02",punto_id:"a1b2c3d4-0002-4000-8000-000000000002",timestamp:"2026-11-29T19:00:00Z",distancia_cm:15,altura_util_cm:100,peso_acumulado_kg:5.2,voltaje_bateria_v:3.88,temperatura_c:25.1,estado_tapa:"cerrada"},null,{"X-Device-Token":deviceToken});
  assert.equal(okReading.status,201);
  assert.equal(okReading.payload.ocupacion_pct,85);
  assert.equal(okReading.payload.alerta_80_activa,true);

  const openLid=await request("POST","/api/lecturas",{nodo_id:"NOD-WIFI-TEST-02",punto_id:"a1b2c3d4-0002-4000-8000-000000000002",timestamp:"2026-11-29T19:05:00Z",distancia_cm:5,altura_util_cm:100,peso_acumulado_kg:5.2,voltaje_bateria_v:3.88,temperatura_c:25.1,estado_tapa:"abierta"},null,{"X-Device-Token":deviceToken});
  assert.equal(openLid.status,201);
  assert.equal(openLid.payload.alerta_80_activa,false);
  assert.equal(openLid.payload.descartada_tapa_abierta,true);

  const wrongPoint=await request("POST","/api/lecturas",{nodo_id:"NOD-WIFI-TEST-02",punto_id:"a1b2c3d4-0001-4000-8000-000000000001",timestamp:"2026-11-29T19:10:00Z",distancia_cm:20,altura_util_cm:100,peso_acumulado_kg:1,voltaje_bateria_v:3.9,estado_tapa:"cerrada"},null,{"X-Device-Token":deviceToken});
  assert.equal(wrongPoint.status,403);

  const deniedPoints=await request("GET","/api/puntos",null,null,{"X-Device-Token":deviceToken});
  assert.equal(deniedPoints.status,403);

  const revoked=await request("PATCH",`/api/dispositivos-iot/${created.payload.id}/estado`,{estado:"revocado"},adminToken);
  assert.equal(revoked.status,200);
  assert.equal(revoked.payload.estado,"revocado");

  const afterRevoke=await request("POST","/api/lecturas",{nodo_id:"NOD-WIFI-TEST-02",punto_id:"a1b2c3d4-0002-4000-8000-000000000002",timestamp:"2026-11-29T19:15:00Z",distancia_cm:20,altura_util_cm:100,peso_acumulado_kg:1,voltaje_bateria_v:3.9,estado_tapa:"cerrada"},null,{"X-Device-Token":deviceToken});
  assert.equal(afterRevoke.status,401);
});

test("Frontend Modulo 1, Fase 2 y Fase 3 servido en / incluye Login, App Shell, Catalogo y Wizard 3 pasos",async()=>{
  const res=await fetch(base+"/");
  assert.equal(res.status,200);
  const html=await res.text();
  assert.match(html,/id="login-form"/);
  assert.match(html,/id="citizen-pilot-notice"/);
  assert.match(html,/id="iot-devices-card"/);
  assert.match(html,/id="sidebar-nav"/);
  assert.match(html,/id="toast-container"/);
  assert.match(html,/id="confirm-modal"/);
  assert.match(html,/id="catalog-cards"/);
  assert.match(html,/id="wiz-pane-1"/);
  assert.match(html,/id="wiz-pane-2"/);
  assert.match(html,/id="wiz-pane-3"/);
  assert.match(html,/id="route-kpis"/);
  assert.doesNotMatch(html,/id="role-select"/);
});

test("Fase 3: chofer consulta su ruta con coordenadas, avanza estados y admin crea nueva ruta",async()=>{
  const chofer=await request("POST","/api/auth/login",{username:"chofer@reciclave.local",password:"Piloto123!"});
  const choferToken=chofer.payload.access_token;
  const routes=await request("GET","/api/rutas",null,choferToken);
  assert.equal(routes.status,200);
  assert.ok(routes.payload.rutas.length>=1);
  const firstRoute=routes.payload.rutas[0];
  const stop=firstRoute.orden.find((s)=>s.tipo==="punto");
  assert.ok(stop.latitud && stop.longitud && stop.entidad_nombre);

  const started=await request("PATCH",`/api/rutas/${firstRoute.id}/estado`,{estado:"en_curso"},choferToken);
  assert.equal(started.status,200);
  assert.equal(started.payload.estado,"en_curso");

  const done=await request("PATCH",`/api/rutas/${firstRoute.id}/estado`,{estado:"completada"},choferToken);
  assert.equal(done.status,200);
  assert.equal(done.payload.estado,"completada");

  const admin=await request("POST","/api/auth/login",{username:"admin@reciclave.local",password:"Piloto123!"});
  const created=await request("POST","/api/rutas",{puntos:["a1b2c3d4-0004-4000-8000-000000000004","a1b2c3d4-0006-4000-8000-000000000006"],distancia_estimada_km:5.2},admin.payload.access_token);
  assert.equal(created.status,201);
  assert.equal(created.payload.estado,"pendiente");
});

test("Fase 2: GET /api/entidades/:id/canjes devuelve historial propio y bloquea otra entidad",async()=>{
  const jefe=await request("POST","/api/auth/login",{username:"jefe.figueroa@reciclave.local",password:"Piloto123!"});
  const token=jefe.payload.access_token;
  const own=await request("GET","/api/entidades/11111111-2222-4333-8444-555555555555/canjes",null,token);
  assert.equal(own.status,200);
  assert.ok(Array.isArray(own.payload.canjes));
  assert.ok(own.payload.canjes.length>=1);
  const denied=await request("GET","/api/entidades/51111111-2222-4333-8444-555555555555/canjes",null,token);
  assert.equal(denied.status,403);
});

test("ESP32-S3 /api/v1/telemetria valida x-api-key, persiste lectura, actualiza mapa y exporta CSV",async()=>{
  const unauth=await request("POST","/api/v1/telemetria",{contenedor_id:"CONT-01",distancia_cm:21.0,porcentaje_llenado:80,peso_kg:6.45,bateria_v:3.85,alerta_80:true});
  assert.equal(unauth.status,401);

  const invalid=await request("POST","/api/v1/telemetria",{contenedor_id:"CONT-01",distancia_cm:21.0,porcentaje_llenado:150,alerta_80:true},null,{"x-api-key":"esp32_test_key_9f8a7b6c5d4e3f2a1"});
  assert.equal(invalid.status,422);

  const ok=await request("POST","/api/v1/telemetria",{contenedor_id:"CONT-01",distancia_cm:21.0,porcentaje_llenado:80,peso_kg:6.45,bateria_v:3.85,alerta_80:true},null,{"x-api-key":"esp32_test_key_9f8a7b6c5d4e3f2a1"});
  assert.equal(ok.status,201);
  assert.equal(ok.payload.status,"ok");
  assert.equal(ok.payload.alerta_activada,true);
  assert.equal(ok.payload.punto_vinculado,"P-01");

  const admin=await request("POST","/api/auth/login",{username:"admin@reciclave.local",password:"Piloto123!"});
  const list=await request("GET","/api/v1/telemetria?contenedor_id=CONT-01",null,admin.payload.access_token);
  assert.equal(list.status,200);
  assert.equal(list.payload.total,1);
  assert.equal(list.payload.lecturas[0].peso_kg,6.45);
  assert.equal(list.payload.lecturas[0].alerta_80,true);

  const csvRes=await fetch(base+"/api/v1/telemetria?formato=csv",{headers:{Authorization:`Bearer ${admin.payload.access_token}`}});
  assert.equal(csvRes.status,200);
  const csvText=await csvRes.text();
  assert.match(csvText,/contenedor_id,distancia_cm,porcentaje_llenado/);
  assert.match(csvText,/CONT-01,21,80,6\.45,3\.85,true/);
});
