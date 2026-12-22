const crypto = require('crypto');
const { consulta } = require('../../datos/db');
const { ErrorUsuario, responder } = require('../../plataforma/errores');
const registro = require('../../plataforma/registro');
const { cifrar, descifrar } = require('./cifrado');
const correo = require('../correo/correo');
const sso = require('./sso');
const agente = require('../agentes/agentes');

const COOKIE = 'ha_sesion';
const HORAS_SESION = 12;
const REVISAR_MIN = 15;
const MAX_FALLOS = 5;
const BLOQUEO_MS = 15 * 60 * 1000;
const MINUTOS_RECUPERACION = 30;
const MAX_RECUPERACIONES = 3;
const CLAVE_MINIMA = 10;

const fallos = new Map();
const recuperaciones = new Map();

function emailValido(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) && email.length <= 200;
}

function hashClave(clave) {
  const sal = crypto.randomBytes(16);
  const hash = crypto.scryptSync(clave, sal, 64);
  return 'scrypt$' + sal.toString('hex') + '$' + hash.toString('hex');
}

function claveCorrecta(clave, guardado) {
  const partes = String(guardado).split('$');
  if (partes.length !== 3 || partes[0] !== 'scrypt') return false;

  const esperado = Buffer.from(partes[2], 'hex');
  const calculado = crypto.scryptSync(clave, Buffer.from(partes[1], 'hex'), esperado.length);
  return crypto.timingSafeEqual(esperado, calculado);
}

function hashToken(token) {
  return crypto.createHash('sha256').update(token).digest('hex');
}

function leerCookie(req) {
  const cabecera = req.headers.cookie || '';
  for (const trozo of cabecera.split(';')) {
    const i = trozo.indexOf('=');
    if (i > -1 && trozo.slice(0, i).trim() === COOKIE) {
      return trozo.slice(i + 1).trim();
    }
  }
  return '';
}

// La cookie vale solo para la ruta del portal (/soporte/ en el servidor DEV/PRO).
function rutaCookie(req) {
  return (req.prefijo || '') + '/';
}

function opcionesCookie(req) {
  return {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.PORTAL_COOKIE_SECURE === '1',
    path: rutaCookie(req),
    maxAge: HORAS_SESION * 60 * 60 * 1000
  };
}

// Crea el primer usuario a partir del entorno si la tabla está vacía.
async function asegurarAdmin() {
  // Con Keycloak no hay usuario local: cada uno se crea al entrar por primera vez.
  if (sso.activo()) return;
  const [{ total }] = await consulta('SELECT COUNT(*) AS total FROM ha_usuario');
  if (total > 0) return;

  const usuario = process.env.PORTAL_ADMIN_USER;
  const clave = process.env.PORTAL_ADMIN_PASSWORD;
  if (!usuario || !clave) {
    registro.aviso('sin_usuarios', { motivo: 'Falta PORTAL_ADMIN_USER o PORTAL_ADMIN_PASSWORD: nadie podrá entrar.' });
    return;
  }

  await consulta(
    'INSERT INTO ha_usuario (usuario, clave_hash, rol, email, creado_en) VALUES (?, ?, ?, ?, UTC_TIMESTAMP())',
    [usuario, hashClave(clave), 'admin', process.env.PORTAL_ADMIN_EMAIL || '']
  );
  registro.info('usuario_inicial');
}

// Si el usuario inicial aún no tiene correo, toma el del entorno. Así una
// instalación anterior al correo queda lista sin tocar la base de datos.
async function asegurarEmailAdmin() {
  const email = process.env.PORTAL_ADMIN_EMAIL || '';
  const usuario = process.env.PORTAL_ADMIN_USER || '';
  if (!email || !usuario || !emailValido(email)) return;

  await consulta("UPDATE ha_usuario SET email = ? WHERE usuario = ? AND email = ''", [email, usuario]);
}

// Abre la sesión del portal (cookie) para un usuario ya comprobado.
async function abrirSesion(req, res, fila, refresco) {
  const token = crypto.randomBytes(32).toString('hex');
  await consulta(
    `INSERT INTO ha_sesion (token_hash, usuario_id, caduca_en, creado_en, refresco, revisada_en)
     VALUES (?, ?, UTC_TIMESTAMP() + INTERVAL ? HOUR, UTC_TIMESTAMP(), ?, UTC_TIMESTAMP())`,
    [hashToken(token), fila.id, HORAS_SESION, refresco ? cifrar(refresco, token) : null]
  );
  await consulta('DELETE FROM ha_sesion WHERE caduca_en < UTC_TIMESTAMP()');
  res.cookie(COOKIE, token, opcionesCookie(req));

  // El aviso no retrasa la entrada ni la impide si el correo falla.
  if (fila.email) {
    correo.avisoAcceso(fila.email, fila.usuario, {
      ip: req.ip,
      navegador: String(req.headers['user-agent'] || 'desconocido').slice(0, 160)
    }).catch(() => {});
  }
}

// Con Keycloak no hay contraseñas del portal.
function soloLocal() {
  if (sso.activo()) throw new ErrorUsuario('La entrada es con Keycloak.', 404, 'entrada_keycloak');
}

async function iniciarSesion(req, res) {
  soloLocal();
  const ip = req.ip;
  const intentos = fallos.get(ip);
  if (intentos && intentos.n >= MAX_FALLOS && Date.now() < intentos.hasta) {
    return responder(req, res, 429, 'Demasiados intentos. Espera unos minutos.', 'demasiados_intentos');
  }

  const usuario = String((req.body && req.body.usuario) || '').trim();
  const clave = String((req.body && req.body.clave) || '');
  const filas = await consulta('SELECT id, usuario, clave_hash, email FROM ha_usuario WHERE usuario = ?', [usuario]);

  if (!filas.length || !claveCorrecta(clave, filas[0].clave_hash)) {
    const n = intentos && Date.now() < intentos.hasta ? intentos.n + 1 : 1;
    fallos.set(ip, { n: n, hasta: Date.now() + BLOQUEO_MS });
    return responder(req, res, 401, 'Usuario o contraseña incorrectos.', 'entrada_incorrecta');
  }

  fallos.delete(ip);

  await abrirSesion(req, res, filas[0]);
  res.json({ usuario: filas[0].usuario });
}

// ── Keycloak ──────────────────────────────────────────────────────────────
const COOKIE_SSO = 'ha_sso';

const ESTILO = ':root{color-scheme:light dark}body{margin:0;min-height:100vh;display:grid;place-items:center;' +
  'font:16px/1.5 system-ui,sans-serif;background:light-dark(#f4f6f8,#111418);color:light-dark(#17202a,#e8ebef)}' +
  'main{box-sizing:border-box;width:min(420px,calc(100% - 32px));padding:32px;border:1px solid light-dark(#dfe4ea,#2c323b);' +
  'border-radius:12px;background:light-dark(#fff,#1a1e24)}h1{font-size:20px;margin:16px 0 8px}p{margin:0 0 24px}' +
  'a{display:inline-flex;align-items:center;min-height:44px;padding:0 18px;border-radius:8px;font-weight:600;' +
  'text-decoration:none;background:light-dark(#1d4f7a,#8fbde6);color:light-dark(#fff,#17202a)}';

function pagina(res, status, titulo, texto, enlace) {
  const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  res.status(status).type('html').send('<!DOCTYPE html><html lang="es"><head><meta charset="utf-8">' +
    '<meta name="viewport" content="width=device-width, initial-scale=1"><title>' + esc(titulo) + '</title>' +
    '<style>' + ESTILO + '</style></head><body><main><img src="img/odin.png" alt="" width="48" height="48">' +
    '<h1>' + esc(titulo) + '</h1><p>' + esc(texto) + '</p>' +
    '<a href="' + esc(enlace.url) + '">' + esc(enlace.texto) + '</a></main></body></html>');
}

// /login: a la pantalla de Keycloak, con un valor de un solo uso para la vuelta.
function irAKeycloak(req, res) {
  const estado = crypto.randomBytes(24).toString('hex');
  res.cookie(COOKIE_SSO, estado, { ...opcionesCookie(req), maxAge: 10 * 60 * 1000 });
  res.redirect(sso.urlLogin(req, estado));
}

// La fila del portal de quien entra por Keycloak; se crea la primera vez. Si
// PORTAL_ADMIN_SSO es su usuario, hereda el usuario local de antes
// (PORTAL_ADMIN_USER) con todo lo suyo: sesiones de trabajo, cronómetro, correos.
async function filaDeKeycloak(p) {
  const buscar = () => consulta('SELECT id, usuario, email FROM ha_usuario WHERE usuario = ?', [p.usuario]);
  let [fila] = await buscar();
  const hereda = process.env.PORTAL_ADMIN_SSO || '';
  const local = process.env.PORTAL_ADMIN_USER || '';
  if (!fila && hereda && local && hereda === p.usuario && local !== p.usuario) {
    await consulta('UPDATE ha_usuario SET usuario = ? WHERE usuario = ?', [p.usuario, local]);
    [fila] = await buscar();
    if (fila) registro.info('hereda_usuario_local');
  }
  if (!fila) {
    await consulta(
      "INSERT IGNORE INTO ha_usuario (usuario, clave_hash, rol, email, creado_en) VALUES (?, '!keycloak', 'admin', ?, UTC_TIMESTAMP())",
      [p.usuario, emailValido(p.email) ? p.email : '']
    );
    [fila] = await buscar();
  }
  return fila;
}

// /sso: vuelta de Keycloak.
async function vueltaDeKeycloak(req, res) {
  const estado = String(req.query.state || '');
  const guardado = (String(req.headers.cookie || '').match(/(?:^|;\s*)ha_sso=([a-f0-9]{48})/) || [])[1];
  res.clearCookie(COOKIE_SSO, { path: rutaCookie(req) });
  const reintentar = { url: 'login', texto: 'Volver a entrar' };

  if (!guardado || !req.query.code || estado.length !== guardado.length ||
      !crypto.timingSafeEqual(Buffer.from(estado), Buffer.from(guardado))) {
    return pagina(res, 400, 'No se ha podido entrar', 'La vuelta de Keycloak no es válida o ha caducado.', reintentar);
  }

  const p = await sso.completar(req, String(req.query.code)).catch((e) => {
    registro.error('keycloak', { motivo: e.message });
    return null;
  });
  if (!p) return pagina(res, 502, 'No se ha podido entrar', 'Keycloak no ha confirmado la entrada.', reintentar);

  // Hoy el portal es solo de administración: entra quien administra la app (IT o …/Admin).
  if (!p.entra || !p.admin) {
    return pagina(res, 403, 'Sin acceso', p.usuario + ' no tiene acceso a este portal.',
      { url: sso.urlLogout(req), texto: 'Entrar con otro usuario' });
  }

  const fila = await filaDeKeycloak(p);
  await abrirSesion(req, res, fila, p.refresco);
  res.redirect('/');
}

// Pide un enlace para restablecer la contraseña. Responde siempre lo mismo,
// exista o no el usuario, para no revelar qué cuentas hay.
async function pedirRecuperacion(req, res) {
  soloLocal();
  const ip = req.ip;
  const intentos = recuperaciones.get(ip);
  if (intentos && intentos.n >= MAX_RECUPERACIONES && Date.now() < intentos.hasta) {
    return responder(req, res, 429, 'Demasiadas peticiones. Espera unos minutos.', 'demasiados_intentos');
  }
  recuperaciones.set(ip, {
    n: intentos && Date.now() < intentos.hasta ? intentos.n + 1 : 1,
    hasta: Date.now() + BLOQUEO_MS
  });

  const dato = String((req.body && req.body.usuario) || '').trim();
  const [fila] = dato
    ? await consulta("SELECT id, usuario, email FROM ha_usuario WHERE (usuario = ? OR email = ?) AND email <> ''", [dato, dato])
    : [];

  if (fila && correo.activo()) {
    const token = crypto.randomBytes(32).toString('hex');
    await consulta('DELETE FROM ha_recuperacion WHERE usuario_id = ? OR caduca_en < UTC_TIMESTAMP()', [fila.id]);
    await consulta(
      'INSERT INTO ha_recuperacion (token_hash, usuario_id, caduca_en) VALUES (?, ?, UTC_TIMESTAMP() + INTERVAL ? MINUTE)',
      [hashToken(token), fila.id, MINUTOS_RECUPERACION]
    );
    correo.recuperacion(fila.email, fila.usuario, token, MINUTOS_RECUPERACION).catch(() => {});
  }

  res.json({ ok: true, mensaje: 'Si la cuenta existe y tiene un correo, te hemos enviado un enlace. Caduca en ' + MINUTOS_RECUPERACION + ' minutos.' });
}

// Cambia la contraseña con un enlace de recuperación: vale una sola vez y
// cierra todas las sesiones abiertas.
async function restablecer(req, res) {
  soloLocal();
  const token = String((req.body && req.body.token) || '');
  const nueva = String((req.body && req.body.nueva) || '');

  const [fila] = /^[a-f0-9]{64}$/.test(token)
    ? await consulta(
        `SELECT r.usuario_id, u.usuario, u.email FROM ha_recuperacion r JOIN ha_usuario u ON u.id = r.usuario_id
          WHERE r.token_hash = ? AND r.caduca_en > UTC_TIMESTAMP()`, [hashToken(token)])
    : [];

  if (!fila) throw new ErrorUsuario('El enlace no es válido o ha caducado. Pide uno nuevo.', 400, 'enlace_no_valido_ha_caducado');
  if (nueva.length < CLAVE_MINIMA) throw new ErrorUsuario('La contraseña debe tener al menos ' + CLAVE_MINIMA + ' caracteres.', 400, 'contrasena_debe_tener_menos_caracteres');

  // Se borra primero el enlace: si dos peticiones llegan a la vez, solo una lo encuentra.
  const borrado = await consulta('DELETE FROM ha_recuperacion WHERE token_hash = ?', [hashToken(token)]);
  if (!borrado.affectedRows) throw new ErrorUsuario('El enlace ya se ha usado. Pide uno nuevo.', 400, 'enlace_ha_usado_pide_uno');

  await consulta('UPDATE ha_usuario SET clave_hash = ? WHERE id = ?', [hashClave(nueva), fila.usuario_id]);
  await consulta('DELETE FROM ha_sesion WHERE usuario_id = ?', [fila.usuario_id]);
  // Cualquier otro enlace pendiente del mismo usuario deja de valer.
  await consulta('DELETE FROM ha_recuperacion WHERE usuario_id = ?', [fila.usuario_id]);
  fallos.clear();

  res.json({ ok: true });
  correo.claveCambiada(fila.email, fila.usuario).catch(() => {});
}

async function cuenta(req) {
  const [fila] = await consulta('SELECT usuario, rol, email FROM ha_usuario WHERE id = ?', [req.usuario.id]);
  return { ...fila, correoActivo: correo.activo(), keycloak: sso.activo() };
}

async function guardarEmail(req, email) {
  email = String(email || '').trim();
  if (email && !emailValido(email)) throw new ErrorUsuario('El correo no tiene un formato válido.', 400, 'correo_no_tiene_formato_valido');

  await consulta('UPDATE ha_usuario SET email = ? WHERE id = ?', [email, req.usuario.id]);
  return cuenta(req);
}

async function correoDePrueba(req) {
  const datos = await cuenta(req);
  if (!datos.email) throw new ErrorUsuario('Guarda antes un correo en tu cuenta.', 400, 'guarda_antes_correo_cuenta');

  const resultado = await correo.prueba(datos.email);
  if (!resultado.enviado) throw new ErrorUsuario(resultado.motivo, 502, 'correo_no_enviado');
  return { ok: true, para: datos.email };
}

async function cerrarSesion(req, res) {
  const token = leerCookie(req);
  if (token) {
    await consulta('DELETE FROM ha_sesion WHERE token_hash = ?', [hashToken(token)]);
  }
  res.clearCookie(COOKIE, { path: rutaCookie(req) });
  // Con Keycloak se cierra también su sesión; si no, la siguiente visita entraría sola.
  res.json(sso.activo() ? { ok: true, salir: sso.urlLogout(req) } : { ok: true });
}

// Cambia la contraseña y cierra el resto de sesiones abiertas del usuario.
async function cambiarClave(req, actual, nueva) {
  soloLocal();
  const [fila] = await consulta('SELECT usuario, clave_hash, email FROM ha_usuario WHERE id = ?', [req.usuario.id]);

  if (!fila || !claveCorrecta(actual, fila.clave_hash)) throw new ErrorUsuario('La contraseña actual no es correcta.', 400, 'contrasena_actual_no_correcta');
  if (nueva.length < CLAVE_MINIMA) throw new ErrorUsuario('La contraseña nueva debe tener al menos ' + CLAVE_MINIMA + ' caracteres.', 400, 'contrasena_nueva_debe_tener_menos');

  await consulta('UPDATE ha_usuario SET clave_hash = ? WHERE id = ?', [hashClave(nueva), req.usuario.id]);
  await consulta('DELETE FROM ha_sesion WHERE usuario_id = ? AND token_hash <> ?',
    [req.usuario.id, hashToken(leerCookie(req))]);
  await consulta('DELETE FROM ha_recuperacion WHERE usuario_id = ?', [req.usuario.id]);
  if (fila.email) correo.claveCambiada(fila.email, fila.usuario).catch(() => {});
}

// En Keycloak se vuelve a preguntar cada 15 minutos si la persona sigue pudiendo entrar. Si dice
// que no, la sesión se cierra; si no contesta, se deja como está y se pregunta en la siguiente.
async function sigueDentro(token, fila) {
  if (!sso.activo() || !fila.toca || !fila.refresco) return true;
  const huella = hashToken(token);
  // Solo pregunta una petición: las que lleguen a la vez siguen con lo que hay.
  const turno = await consulta(
    'UPDATE ha_sesion SET revisada_en = UTC_TIMESTAMP() WHERE token_hash = ? AND revisada_en <= UTC_TIMESTAMP() - INTERVAL ? MINUTE',
    [huella, REVISAR_MIN]
  );
  if (!turno.affectedRows) return true;
  try {
    const p = await sso.refrescar(descifrar(fila.refresco, token));
    if (!p || !p.entra || !p.admin) {
      await consulta('DELETE FROM ha_sesion WHERE token_hash = ?', [huella]);
      return false;
    }
    if (p.refresco) await consulta('UPDATE ha_sesion SET refresco = ? WHERE token_hash = ?', [cifrar(p.refresco, token), huella]);
  } catch (e) {
    registro.error('keycloak', { motivo: e.message });
    await consulta('UPDATE ha_sesion SET revisada_en = UTC_TIMESTAMP() - INTERVAL ? MINUTE WHERE token_hash = ?', [REVISAR_MIN - 1, huella]);
  }
  return true;
}

async function usuarioDeSesion(req) {
  const token = leerCookie(req);
  if (!token) return null;

  // Las sesiones de antes duraban 30 días: también caducan a las 12 horas.
  const [fila] = await consulta(
    `SELECT u.id, u.usuario, u.rol, s.refresco, s.revisada_en <= UTC_TIMESTAMP() - INTERVAL ? MINUTE AS toca
       FROM ha_sesion s JOIN ha_usuario u ON u.id = s.usuario_id
      WHERE s.token_hash = ? AND s.caduca_en > UTC_TIMESTAMP() AND s.creado_en > UTC_TIMESTAMP() - INTERVAL ? HOUR`,
    [REVISAR_MIN, hashToken(token), HORAS_SESION]
  );
  if (!fila || !(await sigueDentro(token, fila))) return null;
  return { id: fila.id, usuario: fila.usuario, rol: fila.rol };
}

// Para la API: sin sesión responde 401.
async function requiereSesion(req, res, next) {
  // Llave de agente (oda_…, src/agente.js): trabaja como quien la creó, sin cookie.
  const a = await agente.comprobar(req);
  if (!a.nada) {
    if (a.error) return responder(req, res, a.status, a.error, a.clave);
    req.usuario = a.usuario;
    req.agente = a.agente;
    return next();
  }
  req.usuario = await usuarioDeSesion(req);
  if (!req.usuario) return responder(req, res, 401, 'Sesión no iniciada.', 'sin_sesion');
  next();
}

module.exports = {
  asegurarAdmin,
  asegurarEmailAdmin,
  iniciarSesion,
  irAKeycloak,
  vueltaDeKeycloak,
  pedirRecuperacion,
  restablecer,
  cuenta,
  guardarEmail,
  correoDePrueba,
  cerrarSesion,
  cambiarClave,
  usuarioDeSesion,
  requiereSesion
};
