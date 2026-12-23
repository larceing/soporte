// Tarifa general y clientes.
const { ruta } = require('../../plataforma/util');
const { soloGeneral } = require('../incidencias/servicio');
const fact = require('./index');

/** @param {import('express').Router} router */
function rutas(router) {
  router.get('/config', ruta(async (req, res) => {
    res.json(await fact.configDe(req.usuario.usuario));
  }));

  router.put('/config', ruta(async (req, res) => {
    await soloGeneral(req);
    res.json(await fact.configGuardar(req.body || {}));
  }));

  router.get('/clientes', ruta(async (req, res) => {
    res.json(await fact.clientes(req.usuario.usuario));
  }));

  router.post('/clientes', ruta(async (req, res) => {
    res.json(await fact.clienteGuardar(req.body || {}, req.usuario.usuario));
  }));
}

module.exports = { rutas };
