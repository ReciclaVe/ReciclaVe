"use strict";

const fs = require("node:fs");
const assert = require("node:assert/strict");

const read = (file) => fs.readFileSync(file, "utf8");

assert.doesNotMatch(read("README.md"), /demo\/index\.html|TU-USUARIO|NOMBRE-DEL-REPO/);
assert.doesNotMatch(read("docs/referencia/Resumen_diapositivas.md"), /INSTRUCCIÓN PARA CLAUDE|Claude,/i);

assert.match(read("docs/referencia/Anteproyecto.md"), /Línea base histórica/i);
assert.match(read("docs/referencia/Resumen_diapositivas.md"), /Línea base histórica/i);
assert.match(read("docs/referencia/Sistema_informatico_v3.md"), /Sin exigencias universitarias formales registradas/i);

assert.match(read("docs/referencia/Presupuesto_Proyecto_Reciclaje_v2.md"), /747,30 – 1\.331,30/);
assert.match(read("docs/referencia/Presupuesto_Proyecto_Reciclaje_v2.md"), /792,30 – 1\.421,30/);

assert.ok(fs.existsSync("docs/pdf/README.md"));
assert.ok(fs.existsSync("docs/qa/matriz_defensa.csv"));
assert.ok(fs.existsSync("docs/qa/exigencias_universidad.csv"));
assert.ok(fs.existsSync("economia/assumptions.csv"));

console.log("I5 documentation verification passed");
