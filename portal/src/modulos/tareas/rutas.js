// La conexión con el gestor de tareas.
const { ruta } = require('../../plataforma/util');
const fact = require('../horas');
const { soloGeneral } = require('../incidencias/servicio');
const tareas = require('./tareas');

// El último envío nombra incidencias del grupo general: quien trabaja con su propia empresa no lo ve.
async function estadoPara(usuario) {
  const estado = await tareas.estado();
  return (await fact.vista(usuario)).independiente ? { ...estado, ultima: null } : estado;
}

/** @param {import('express').Router} router */
function rutas(router) {
  // Tareas: dónde está, su llave (nunca se devuelve), el proyecto y cómo fue el último envío.
  router.get('/tareas', ruta(async (req, res) => {
    res.json(await estadoPara(req.usuario.usuario));
  }));

  router.put('/tareas', ruta(async (req, res) => {
    await soloGeneral(req);
    const b = req.body || {};
    res.json(await tareas.guardarConexion({ url: b.url, llave: b.llave, proyecto: b.proyecto, quitar: b.quitar === true }));
  }));

  router.post('/tareas/enviar', ruta(async (req, res) => {
    await tareas.sincronizar();
    res.json(await estadoPara(req.usuario.usuario));
  }));
}

module.exports = { rutas };
