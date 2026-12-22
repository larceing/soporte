// Registro en JSON, una línea por suceso. Sin llaves, contraseñas ni datos personales.
const crypto = require('crypto');

const escribir = (nivel, salida) => (suceso, datos = {}) =>
  salida.write(JSON.stringify({ cuando: new Date().toISOString(), nivel, app: 'odin', suceso, ...datos }) + '\n');

const registro = {
  info: escribir('info', process.stdout),
  aviso: escribir('aviso', process.stderr),
  error: escribir('error', process.stderr)
};

// A cada petición, un número: sale en su línea, en su respuesta y en sus errores.
function peticiones(req, res, next) {
  const dado = String(req.headers['x-request-id'] || '');
  req.id = /^[A-Za-z0-9-]{8,64}$/.test(dado) ? dado : crypto.randomUUID();
  res.set('X-Request-Id', req.id);
  const inicio = process.hrtime.bigint();
  const camino = req.path;
  res.on('finish', () => {
    if (camino === '/api/health' || camino.startsWith('/version')) return;
    registro.info('peticion', {
      peticion: req.id, metodo: req.method, ruta: camino, estado: res.statusCode,
      ms: Math.round(Number(process.hrtime.bigint() - inicio) / 1e6),
      via: req.agente ? 'api' : 'web'
    });
  });
  next();
}

module.exports = { ...registro, peticiones };
