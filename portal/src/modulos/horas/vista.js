// Quién ve qué: el grupo de cada persona y lo que comparte cada una.
const { consulta } = require('../../datos/db');
const { ErrorUsuario } = require('../../plataforma/errores');
const { texto } = require('../../plataforma/util');

// Quién ve qué horas y cobros. Quien tiene su propia empresa de Sindri (ha_sindri_persona) es
// independiente: lo suyo es solo suyo. Lo de los demás es del grupo general (''). Cada uno ve lo de
// su grupo y lo de quien le haya dejado verlo (ha_compartir); nadie más ve lo que cobra otro.
// Un trabajo que ya está en un pedido de Sindri es de la empresa que lo tiene.
function grupoDe(t, independientes) {
  const pedido = t.sindri_pedido !== undefined ? t.sindri_pedido : t.sindriPedido;
  if (pedido) return t.sindri_empresa || '';
  return t.autor && independientes.has(t.autor) ? t.autor : '';
}

// Qué comparte cada uno con quién (ha_compartir): 'horas' (verlas con su importe), 'clientes'
// (usarlos en sus trabajos) e 'incidencias' (verlas y trabajar en ellas; las horas que apunte
// cada uno van a su empresa). dueno '' = el grupo general.
const COMPARTIBLE = ['horas', 'clientes', 'incidencias'];

async function vista(usuario) {
  const independientes = new Set((await consulta('SELECT usuario FROM ha_sindri_persona')).map(f => f.usuario));
  const mio = usuario && independientes.has(usuario) ? usuario : '';
  const filas = await consulta('SELECT dueno, que FROM ha_compartir WHERE usuario = ?', [usuario || '']);
  const de = {};
  COMPARTIBLE.forEach(q => { de[q] = new Set([mio, ...filas.filter(f => f.que === q).map(f => f.dueno)]); });
  return {
    mio,
    independiente: Boolean(mio),
    grupo: t => grupoDe(t, independientes),
    ve: t => de.horas.has(grupoDe(t, independientes)),
    esMio: t => grupoDe(t, independientes) === mio,
    veDe: (que, dueno) => de[que].has(dueno || '')
  };
}

// Qué comparte uno y con quién, y qué le comparten a él.
async function permisos(usuario) {
  const v = await vista(usuario);
  const dejo = await consulta('SELECT usuario, que FROM ha_compartir WHERE dueno = ? ORDER BY usuario, que', [v.mio]);
  const meDejan = await consulta('SELECT dueno, que FROM ha_compartir WHERE usuario = ? ORDER BY dueno, que', [usuario]);
  return {
    independiente: v.independiente,
    dejo: dejo.map(f => ({ usuario: f.usuario, que: f.que })),
    meDejan: meDejan.map(f => ({ de: f.dueno || 'general', que: f.que }))
  };
}

async function permisoGuardar(usuario, otro, que, ver) {
  const v = await vista(usuario);
  const o = texto(otro, 100);
  if (!COMPARTIBLE.includes(que)) throw new ErrorUsuario('Elige qué compartir.', 400, 'elige_compartir');
  if (!o) throw new ErrorUsuario('Indica el usuario.', 400, 'indica_usuario');
  if (o === usuario) throw new ErrorUsuario('Lo tuyo ya lo ves tú.', 400, 'tuyo_ves');
  if (ver) {
    await consulta('INSERT IGNORE INTO ha_compartir (dueno, usuario, que, creado_en) VALUES (?, ?, ?, UTC_TIMESTAMP())', [v.mio, o, que]);
  } else {
    await consulta('DELETE FROM ha_compartir WHERE dueno = ? AND usuario = ? AND que = ?', [v.mio, o, que]);
  }
  return permisos(usuario);
}

module.exports = { grupoDe, COMPARTIBLE, vista, permisos, permisoGuardar };
