// Cabeceras de seguridad y defensa contra peticiones de otras webs.
const { responder } = require('./errores');

const CSP = [
  "default-src 'self'", "script-src 'self'", "style-src 'self' 'unsafe-inline'",
  // https: por el logotipo de la vista previa del correo, que se enseña aislada en un marco.
  "img-src 'self' data: https:", "connect-src 'self'", "frame-src 'self'", "object-src 'none'",
  "frame-ancestors 'none'", "base-uri 'self'", "form-action 'self'"
].join('; ');

function cabeceras(soloHttps) {
  return (req, res, next) => {
    // En producción nada viaja sin cifrar, lo fuerce o no el proxy.
    if (soloHttps) {
      if (req.headers['x-forwarded-proto'] === 'http') {
        return res.redirect(308, 'https://' + req.headers.host + req.prefijo + req.originalUrl);
      }
      res.set('Strict-Transport-Security', 'max-age=31536000');
    }
    res.set({
      'X-Content-Type-Options': 'nosniff',
      'X-Frame-Options': 'DENY',
      'Referrer-Policy': 'same-origin',
      'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
      'Content-Security-Policy': CSP,
      'Cache-Control': 'no-store'
    });
    next();
  };
}

// Los cambios solo se aceptan como JSON y desde la propia web: un formulario de otra no puede
// enviarlos, y junto con la cookie SameSite cierra el paso al CSRF.
function soloPropias(req, res, next) {
  if (req.method === 'GET' || req.method === 'HEAD') return next();
  if (!req.is('application/json')) return responder(req, res, 415, 'Formato no admitido.', 'formato_no_admitido');
  if (req.headers['sec-fetch-site'] === 'cross-site') return responder(req, res, 403, 'Petición de otra web.', 'otra_web');
  next();
}

module.exports = { cabeceras, soloPropias };
