// El error que ve quien usa la app: mensaje en español, código HTTP y una clave fija que la
// pantalla traduce. La clave no cambia aunque cambie el texto.
class ErrorUsuario extends Error {
  /** @param {string} mensaje @param {number} [status] @param {string} [clave] */
  constructor(mensaje, status, clave) {
    super(mensaje);
    this.status = status || 400;
    this.clave = clave || 'no_valido';
  }
}

const CONOCIDOS = {
  'entity.parse.failed': [400, 'La petición no se entiende.', 'peticion_ilegible'],
  'entity.too.large': [413, 'El contenido es demasiado grande.', 'demasiado_grande'],
  ER_DUP_ENTRY: [409, 'Ya existe un registro igual. Recarga y vuelve a intentarlo.', 'ya_existe']
};

// Un solo formato para todos los errores: { ok, error, clave, peticion }.
function responder(req, res, status, mensaje, clave) {
  return res.status(status).json({ ok: false, error: mensaje, clave, peticion: req.id });
}

// El manejador común de Express: lo inesperado se registra y no enseña su detalle.
function manejador(registro) {
  return (err, req, res, next) => {
    if (res.headersSent) return next(err);
    const conocido = CONOCIDOS[err.type] || CONOCIDOS[err.code];
    if (conocido) return responder(req, res, conocido[0], conocido[1], conocido[2]);
    const status = err.status || 500;
    if (status >= 500) registro.error('fallo', { peticion: req.id, motivo: err.message, pila: err.stack });
    if (status === 500) return responder(req, res, 500, 'Error interno. Vuelve a intentarlo.', 'fallo_interno');
    return responder(req, res, status, err.message, err.clave || 'no_valido');
  };
}

module.exports = { ErrorUsuario, responder, manejador };
