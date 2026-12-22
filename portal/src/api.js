// La API de Odin: un solo router con las rutas de cada módulo. Se monta en /api (la dirección de
// siempre, que usan las llaves de agente) y en /api/v1.
const express = require('express');
const { auditar } = require('./plataforma/auditoria');
const sindri = require('./modulos/sindri/sindri');
const tareas = require('./modulos/tareas/tareas');

const router = express.Router();

// Cualquier cambio puede tocar lo pendiente de facturar o las incidencias: Sindri y Tareas se
// ponen al día unos segundos después.
router.use((req, res, next) => {
  if (req.method !== 'GET') res.on('finish', () => { if (res.statusCode < 400) { sindri.programar(); tareas.programar(); } });
  next();
});
router.use(auditar);

for (const modulo of [
  require('./modulos/cuenta/rutas'),
  require('./modulos/incidencias/rutas'),
  require('./modulos/cronometro/rutas'),
  require('./modulos/correo/rutas'),
  require('./modulos/agentes/rutas'),
  require('./modulos/horas/rutas-ajustes'),
  require('./modulos/sindri/rutas'),
  require('./modulos/tareas/rutas'),
  require('./modulos/horas/rutas')
]) modulo.rutas(router);

module.exports = router;
