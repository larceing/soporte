// Quién ha hecho cada cambio, por qué vía (la web o una llave de agente) y cómo acabó. Nunca se
// guarda lo que llevaba la petición.
const { consulta } = require('../datos/db');
const registro = require('./registro');

function auditar(req, res, next) {
  if (req.method === 'GET' || req.method === 'HEAD') return next();
  res.on('finish', () => {
    const accion = req.method + ' ' + (req.route ? req.route.path : req.path);
    consulta(
      'INSERT INTO ha_auditoria (cuando, usuario, via, accion, objeto, estado, peticion) VALUES (UTC_TIMESTAMP(), ?, ?, ?, ?, ?, ?)',
      [req.usuario.usuario, req.agente ? 'api:' + req.agente.nombre : 'web', accion.slice(0, 120),
        String((req.params && req.params.id) || '').slice(0, 40), res.statusCode, req.id]
    ).catch(e => registro.error('auditoria', { peticion: req.id, motivo: e.message }));
  });
  next();
}

module.exports = { auditar };
