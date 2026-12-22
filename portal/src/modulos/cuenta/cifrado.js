// Lo que Odin guarda de Keycloak para revisar permisos va cifrado con el token de la cookie, que no
// se guarda: con la base de datos sola no se puede leer.
const crypto = require('crypto');

const claveDe = token => Buffer.from(crypto.hkdfSync('sha256', token, 'odin', 'refresco', 32));

function cifrar(texto, token) {
  const iv = crypto.randomBytes(12);
  const c = crypto.createCipheriv('aes-256-gcm', claveDe(token), iv);
  const cuerpo = Buffer.concat([c.update(texto, 'utf8'), c.final()]);
  return Buffer.concat([iv, c.getAuthTag(), cuerpo]).toString('base64');
}

function descifrar(guardado, token) {
  const b = Buffer.from(guardado, 'base64');
  const d = crypto.createDecipheriv('aes-256-gcm', claveDe(token), b.subarray(0, 12));
  d.setAuthTag(b.subarray(12, 28));
  return Buffer.concat([d.update(b.subarray(28)), d.final()]).toString('utf8');
}

module.exports = { cifrar, descifrar };
