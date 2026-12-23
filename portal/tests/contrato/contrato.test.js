// La versión de ahora contra lo grabado con la de antes del framework (sha-8b91303): mismas
// respuestas, mismas llamadas a Sindri, Tareas y Mail y mismos datos. Necesita una MariaDB vacía
// (CONTRATO_DB_HOST, CONTRATO_DB_PORT, CONTRATO_DB_USER, CONTRATO_DB_PASSWORD).
//   node portal/tests/contrato/contrato.test.js
const assert = require('assert');
const path = require('path');
const { recorrer } = require('./escenario');

const TABLAS_NUEVAS = new Set(['ha_auditoria', 'ha_esquema']);
const COLUMNAS_NUEVAS = new Set(['refresco', 'revisada_en']);
// Lo que cambia a propósito: las pantallas, que ahora las lleva la interfaz.
const PANTALLAS = /^GET \/($|\?|js\/|css\/|login|restablecer|img\/)/;

// La huella de una tarea resume su título, que lleva el día en que se abrió la incidencia: cambia
// cada día. Se compara que la haya; lo que se manda a Tareas ya se compara en cada llamada.
const conHuella = f => (f.tarea_huella ? { ...f, tarea_huella: '<huella>' } : f);
const sin = (o, fuera) => Object.fromEntries(Object.entries(o).filter(([k]) => !fuera.has(k)));

function paso(p) {
  let datos = p.datos;
  // Los errores llevan además la clave, el número de la petición y ok: false.
  if (p.estado >= 400 && datos && datos.error && datos.peticion) datos = sin(datos, new Set(['ok', 'clave', 'peticion']));
  // Con la misma hora de actividad, el orden entre dos incidencias da igual.
  if (/^GET \/api\/incidencias($|\?)/.test(p.peticion) && Array.isArray(datos)) datos = [...datos].sort((a, b) => a.id - b.id);
  // La versión de antes enseñaba una ruta que no existe (_ALL).
  if (/agente\/rutas/.test(p.peticion) && Array.isArray(datos)) datos = datos.filter(r => r.metodo !== '_ALL');
  if (typeof datos === 'string') datos = datos.replace(/^\| _ALL .*\n/gm, '');
  // El MCP devuelve la respuesta de la API como texto.
  const mcp = datos && datos.result && Array.isArray(datos.result.content) ? datos.result.content[0] : null;
  if (mcp && /"peticion":/.test(mcp.text)) {
    mcp.text = mcp.text.replace(/ *"ok": false,\n/, '').replace(/,\n *"clave": .*\n *"peticion": .*/, '');
  }
  return { ...p, datos };
}

(async () => {
  const antes = require('./esperado.json');
  const ahora = JSON.parse(JSON.stringify(await recorrer(path.join(__dirname, '../..'), 'odin_prueba_contrato')));
  const fallos = [];
  assert.strictEqual(ahora.pasos.length, antes.pasos.length);
  antes.pasos.forEach((a, i) => {
    if (PANTALLAS.test(a.peticion)) return;
    try {
      assert.deepStrictEqual(paso(ahora.pasos[i]), paso(a));
    } catch (e) {
      fallos.push(i + ' ' + a.quien + ' ' + a.peticion + '\n' + e.message);
    }
  });
  for (const tabla of Object.keys(antes.datos)) {
    try {
      assert.deepStrictEqual(ahora.datos[tabla].map(f => conHuella(sin(f, COLUMNAS_NUEVAS))), antes.datos[tabla].map(conHuella));
    } catch (e) {
      fallos.push(tabla + '\n' + e.message);
    }
  }
  const nuevas = Object.keys(ahora.datos).filter(t => !(t in antes.datos) && !TABLAS_NUEVAS.has(t));
  if (nuevas.length) fallos.push('Tablas sin declarar: ' + nuevas.join(', '));
  if (fallos.length) {
    console.error(fallos.join('\n\n'));
    process.exit(1);
  }
  console.log('contrato: ' + antes.pasos.length + ' llamadas y ' + Object.keys(antes.datos).length + ' tablas, igual que antes');
})().catch(e => { console.error(e); process.exit(1); });
