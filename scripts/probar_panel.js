"use strict";
/* Pruebas del panel: node scripts/probar_panel.js
   1. Que panel.js sea ES5 de verdad (el iPad tiene iOS 10.3.3 y su Safari no entiende «...», «??», «?.», etc.).
      Para eso usa acorn: npm install --no-save acorn (si no está, avisa y se salta esa parte).
   2. Las reglas de las lavadoras (copia de app_seminarium/lavadoras.js) y las fechas. */
const fs = require("fs"), path = require("path"), assert = require("assert");
const raiz = path.join(__dirname, "..");
let fallos = 0;
function prueba(nombre, fn) {
  try { fn(); console.log("ok  ", nombre); } catch (e) { fallos++; console.log("FALLA", nombre, "\n     ", e.message); }
}

let acorn = null;
try { acorn = require("acorn"); } catch (e) { console.log("aviso: sin acorn no se comprueba ES5 (npm install --no-save acorn)"); }
if (acorn) prueba("panel.js es ES5", () => acorn.parse(fs.readFileSync(path.join(raiz, "panel.js"), "utf8"), { ecmaVersion: 5 }));

global.LAVADORAS_DATOS = { script_url: "x", aviso_ropa_dentro: 15, libre_tras_horas: 6, maquinas: [{ id: "1", nombre: "Lavadora 1" }] };
const P = require(path.join(raiz, "panel.js"));
const T0 = Date.parse("2026-12-01T17:00:00Z"), MIN = 60000;
const reg = { quien: "Pablo", inicio: "2026-12-01T17:00:00.000Z", fin: "2026-12-01T18:00:00.000Z", sacada: "" };

prueba("libre sin registro o ya sacada", () => {
  assert.strictEqual(P.estadoLavadora(null, T0).estado, "libre");
  assert.strictEqual(P.estadoLavadora(Object.assign({}, reg, { sacada: "2026-12-01T18:05:00Z" }), T0 + 70 * MIN).estado, "libre");
});
prueba("en marcha: minutos que faltan y progreso", () => {
  const e = P.estadoLavadora(reg, T0 + 15 * MIN + 1000);
  assert.strictEqual(e.estado, "en_marcha"); assert.strictEqual(e.faltan, 45); assert.ok(Math.abs(e.progreso - 0.2547) < 0.01);
});
prueba("terminada y ropa dentro a los 15 min", () => {
  assert.strictEqual(P.estadoLavadora(reg, T0 + 70 * MIN).estado, "terminada");
  assert.strictEqual(P.estadoLavadora(reg, T0 + 75 * MIN).estado, "ropa_dentro");
});
prueba("libre a las 6 h de acabar", () => assert.strictEqual(P.estadoLavadora(reg, T0 + 60 * MIN + 6 * 60 * MIN).estado, "libre"));
prueba("fechas de Open-Meteo en hora local", () => {
  const d = P.fechaLocal("2026-12-01T18:00");
  assert.strictEqual(d.getHours(), 18); assert.strictEqual(d.getDate(), 1);
});
prueba("semana de la hoja: el domingo anterior", () => {
  assert.strictEqual(P.domingoDe(new Date(2026, 11, 1)), "2026-11-29");
  assert.strictEqual(P.domingoDe(new Date(2026, 10, 29)), "2026-11-29");
});
prueba("duración en texto", () => { assert.strictEqual(P.duracion(80), "1 h 20 min"); assert.strictEqual(P.duracion(45), "45 min"); });

prueba("pomodoro: estudio → descanso → estudio, y descanso largo cada 4", () => {
  const cfg = { estudio: 25, corto: 5, largo: 15, cada: 4 };
  let e = P.avanzarPomodoro({ fase: "estudio", hechos: 0, fin: 1000 }, cfg, 999);
  assert.strictEqual(e.cambios, 0);
  e = P.avanzarPomodoro({ fase: "estudio", hechos: 0, fin: 1000 }, cfg, 1000);
  assert.deepStrictEqual([e.fase, e.hechos, e.fin], ["corto", 1, 1000 + 5 * MIN]);
  e = P.avanzarPomodoro({ fase: "corto", hechos: 1, fin: 1000 }, cfg, 2000);
  assert.deepStrictEqual([e.fase, e.hechos], ["estudio", 1]);
  e = P.avanzarPomodoro({ fase: "estudio", hechos: 3, fin: 1000 }, cfg, 1000);
  assert.deepStrictEqual([e.fase, e.hechos, e.fin], ["largo", 4, 1000 + 15 * MIN]);
  // Si el iPad estuvo dormido, se ponen al día todas las fases que acabaron.
  e = P.avanzarPomodoro({ fase: "estudio", hechos: 0, fin: 0 + 1 }, cfg, 1 + 5 * MIN + 1);
  assert.deepStrictEqual([e.fase, e.hechos, e.cambios], ["estudio", 1, 2]);
});

prueba("la versión coincide en panel.js, version.json e index.html", () => {
  const v = /var VERSION = "([^"]+)"/.exec(fs.readFileSync(path.join(raiz, "panel.js"), "utf8"))[1];
  assert.strictEqual(JSON.parse(fs.readFileSync(path.join(raiz, "version.json"), "utf8")).version, v, "version.json");
  const html = fs.readFileSync(path.join(raiz, "index.html"), "utf8");
  assert.ok(html.includes(`panel.css?v=${v}"`) && html.includes(`panel.js?v=${v}"`), "los ?v= de index.html");
});

if (fallos) { console.log(`\n${fallos} prueba(s) fallida(s)`); process.exit(1); }
console.log("\nTodo bien.");
