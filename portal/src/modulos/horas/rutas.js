// Horas: sesiones de trabajo y gastos.
const { ruta } = require('../../plataforma/util');
const incidencias = require('../incidencias/incidencias');
const { conSesiones } = require('../incidencias/servicio');
const fact = require('./index');

/** @param {import('express').Router} router */
function rutas(router) {
  router.get('/trabajos', ruta(async (req, res) => {
    res.json(await fact.trabajos(req.query, req.usuario.usuario));
  }));

  // Cuánto se ha cobrado, está en Sindri y queda pendiente, por mes. Solo consulta.
  router.get('/resumen', ruta(async (req, res) => {
    res.json(await fact.resumen(req.query, req.usuario.usuario));
  }));

  // Tu tarifa por hora: la de tus sesiones nuevas.
  router.get('/horas/tarifa', ruta(async (req, res) => {
    res.json(await fact.tarifaVer(req.usuario.usuario));
  }));

  router.put('/horas/tarifa', ruta(async (req, res) => {
    res.json(await fact.tarifaGuardar(req.usuario.usuario, (req.body || {}).tarifa));
  }));

  // Qué compartes (horas, clientes, incidencias) y con quién, y qué te comparten a ti.
  router.get('/compartir', ruta(async (req, res) => {
    res.json(await fact.permisos(req.usuario.usuario));
  }));

  router.put('/compartir', ruta(async (req, res) => {
    const b = req.body || {};
    res.json(await fact.permisoGuardar(req.usuario.usuario, b.usuario, b.que, b.ver === true));
  }));

  router.post('/trabajos/gasto', ruta(async (req, res) => {
    await fact.gastoCrear(req.body || {}, req.usuario.usuario);
    res.status(201).json({ ok: true });
  }));

  // Corregir una sesión: hora de inicio, de fin y lo que se hizo. Devuelve la incidencia al día.
  router.put('/trabajos/:id', ruta(async (req, res) => {
    const hecho = await fact.trabajoEditar(req.params.id, req.body || {}, req.usuario.usuario);
    res.json(hecho.incidenciaId
      ? { ...hecho, incidencia: await conSesiones(await incidencias.obtener(hecho.incidenciaId), req.usuario.usuario) }
      : hecho);
  }));

  // Apuntar como cobradas unas sesiones que se cobraron fuera de Sindri, y deshacerlo.
  router.post('/cobros', ruta(async (req, res) => {
    res.status(201).json(await fact.cobroMarcar(req.body || {}, req.usuario.usuario));
  }));

  router.post('/cobros/:id/deshacer', ruta(async (req, res) => {
    res.json(await fact.cobroDeshacer(req.params.id, req.usuario.usuario));
  }));

  router.post('/trabajos/:id/estado', ruta(async (req, res) => {
    await fact.trabajoEstado(req.params.id, req.body.estado, req.usuario.usuario);
    res.json({ ok: true });
  }));
}

module.exports = { rutas };
