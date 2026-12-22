// /api/health: siempre 200; lo que falla va en el cuerpo. Sin direcciones ni llaves.
const db = require('../datos/db');
const { versionEsquema } = require('../datos/migraciones');
const correo = require('../modulos/correo/correo');
const sso = require('../modulos/cuenta/sso');
const sindri = require('../modulos/sindri/sindri');
const tareas = require('../modulos/tareas/tareas');
const { VERSION, entorno } = require('../config');

const conexion = e => (!e.configurado ? 'sin_configurar' : e.ultima && e.ultima.ok === false ? 'error' : 'bien');

async function salud(req, res) {
  let base = 'bien';
  let esquema = null;
  let sistemas = {};
  try {
    await db.consulta('SELECT 1');
    esquema = await versionEsquema();
    sistemas = {
      sindri: conexion(await sindri.estado()),
      tareas: conexion(await tareas.estado()),
      correo: correo.activo() ? 'bien' : 'sin_configurar'
    };
  } catch (e) {
    base = 'error';
  }
  res.json({ ok: base === 'bien', version: VERSION, entorno: entorno(), auth: sso.activo() ? 'sso' : 'local', base_de_datos: base, esquema, sistemas });
}

module.exports = { salud };
