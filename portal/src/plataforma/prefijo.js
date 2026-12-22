// Odin puede vivir bajo una ruta (dev.<dominio>/soporte/) o en la raíz de su propio dominio. El
// servidor quita el prefijo y lo manda en X-Forwarded-Prefix; si no lo manda y se entra por otra
// dirección que la pública, es un dominio propio y no hay prefijo.
const PREFIJO_VALIDO = /^(\/[A-Za-z0-9._-]+)*$/;

function enOtroDominio(req) {
  try {
    const publica = new URL(process.env.APP_URL_PUBLICA || '').hostname;
    return new URL('http://' + req.headers.host).hostname !== publica;
  } catch (e) {
    return true;
  }
}

function prefijoDe(req) {
  const valor = String(req.headers['x-forwarded-prefix'] || '').trim().replace(/\/+$/, '');
  if (valor && PREFIJO_VALIDO.test(valor)) return valor;
  const base = String(process.env.APP_RUTA_BASE || '').trim().replace(/\/+$/, '');
  return base && PREFIJO_VALIDO.test(base) && !enOtroDominio(req) ? base : '';
}

// Antepone el prefijo a una dirección local absoluta ('/login' -> '/soporte/login').
function conPrefijo(prefijo, url) {
  if (!prefijo || typeof url !== 'string') return url;
  if (url.startsWith('/') && !url.startsWith('//') && url !== prefijo && !url.startsWith(prefijo + '/')) {
    return prefijo + url;
  }
  return url;
}

// La lista de aplicaciones: el nivel de arriba. En un dominio propio no la hay.
function portadaDe(prefijo) {
  return prefijo ? prefijo.slice(0, prefijo.lastIndexOf('/') + 1) : '';
}

module.exports = { prefijoDe, portadaDe, conPrefijo };
