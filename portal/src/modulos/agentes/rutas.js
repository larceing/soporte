// Llaves de agente: cada persona, las suyas (con una llave de agente no se llega aquí).
const { ruta } = require('../../plataforma/util');
const agente = require('./agentes');

/** @param {import('express').Router} router */
function rutas(router) {
  router.get('/llaves-agente', ruta(async (req, res) => {
    res.json(await agente.listar(req.usuario.id));
  }));

  router.post('/llaves-agente', ruta(async (req, res) => {
    res.status(201).json(await agente.crear(req.usuario.id, req.body || {}));
  }));

  router.post('/llaves-agente/:id/revocar', ruta(async (req, res) => {
    res.json(await agente.revocar(req.usuario.id, req.params.id));
  }));
}

module.exports = { rutas };
