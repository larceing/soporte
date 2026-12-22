// Cobros hechos fuera de Sindri, apuntados a mano en Horas.
const { consulta } = require('../../datos/db');
const { ErrorUsuario } = require('../../plataforma/errores');
const { esDia, redondear, texto } = require('../../plataforma/util');
const incidencias = require('../incidencias/incidencias');
const { MARCA_COBRO, codigoLibre } = require('./trabajos');
const { vista } = require('./vista');

async function cobroMarcar(datos, usuario) {
  const ids = [...new Set((Array.isArray(datos.ids) ? datos.ids : []).map(Number).filter(n => n > 0))];
  if (!ids.length) throw new ErrorUsuario('Elige qué sesiones se cobraron.', 400, 'elige_sesiones_cobraron');
  if (ids.length > 500) throw new ErrorUsuario('Como máximo 500 de una vez.', 400, 'como_maximo_500_vez');
  if (!esDia(datos.fecha)) throw new ErrorUsuario('Indica la fecha del cobro.', 400, 'indica_fecha_cobro');

  const filas = await consulta(
    `SELECT id, cliente_id, dia, importe, estado, pago_id, sindri_pedido, sindri_empresa, autor
       FROM ha_trabajo WHERE id IN (?)`, [ids]);
  if (filas.length !== ids.length) throw new ErrorUsuario('Alguna sesión ya no existe. Recarga la lista.', 404, 'alguna_sesion_no_existe_recarga');
  const v = usuario !== undefined ? await vista(usuario) : null;
  if (v && filas.some(t => !v.esMio(t))) throw new ErrorUsuario('Hay sesiones que no son tuyas: las marca quien las apuntó.', 403, 'hay_sesiones_no_son_tuyas');
  if (filas.some(t => t.pago_id)) throw new ErrorUsuario('Alguna sesión ya está cobrada.', 409, 'alguna_sesion_cobrada');
  if (filas.some(t => t.estado === 'NO_COBRAR')) throw new ErrorUsuario('Alguna sesión está como «No se factura».', 409, 'alguna_sesion_como_no_factura');
  if (new Set(filas.map(t => t.cliente_id)).size > 1) throw new ErrorUsuario('Marca juntas solo sesiones del mismo cliente.', 400, 'marca_juntas_solo_sesiones_mismo');

  const importe = redondear(filas.reduce((s, t) => s + Number(t.importe), 0));
  const dias = filas.map(t => t.dia).sort();
  const concepto = texto(datos.concepto, 255) || 'Cobro del ' + dias[0] + ' al ' + dias[dias.length - 1];
  const observaciones = MARCA_COBRO + (usuario ? ' por ' + usuario : '') + '.' + (datos.nota ? ' ' + texto(datos.nota, 2000) : '');
  const codigo = await codigoLibre('PAG');

  const pagoId = await incidencias.enTransaccion(async con => {
    const [r] = await con.query(
      `INSERT INTO ha_pago (codigo, cliente_id, fecha_pago, periodo_desde, periodo_hasta, importe, metodo, concepto, observaciones, creado_en)
       VALUES (?, ?, ?, ?, ?, ?, '', ?, ?, UTC_TIMESTAMP())`,
      [codigo, filas[0].cliente_id, datos.fecha, dias[0], dias[dias.length - 1], importe, concepto, observaciones]);
    await con.query('UPDATE ha_trabajo SET pago_id = ? WHERE id IN (?) AND pago_id IS NULL', [r.insertId, ids]);
    return r.insertId;
  });
  return { pagoId, codigo, sesiones: ids.length, importe, enSindri: filas.filter(t => t.sindri_pedido).length };
}

// Deshace un cobro apuntado en Horas: sus sesiones vuelven a donde estaban.
async function cobroDeshacer(pagoId, usuario) {
  const [p] = await consulta('SELECT id, codigo, observaciones FROM ha_pago WHERE id = ?', [Number(pagoId) || 0]);
  if (!p) throw new ErrorUsuario('Cobro no encontrado.', 404, 'cobro_no_encontrado');
  if (!String(p.observaciones || '').startsWith(MARCA_COBRO)) throw new ErrorUsuario('Ese cobro viene del gestor antiguo y no se deshace desde aquí.', 409, 'cobro_viene_gestor_antiguo_no');
  const filas = await consulta('SELECT id, sindri_pedido, sindri_empresa, autor FROM ha_trabajo WHERE pago_id = ?', [p.id]);
  const v = usuario !== undefined ? await vista(usuario) : null;
  if (v && filas.some(t => !v.esMio(t))) throw new ErrorUsuario('Ese cobro tiene sesiones que no son tuyas.', 403, 'cobro_tiene_sesiones_no_son');

  await incidencias.enTransaccion(async con => {
    await con.query('UPDATE ha_trabajo SET pago_id = NULL WHERE pago_id = ?', [p.id]);
    await con.query('DELETE FROM ha_pago WHERE id = ?', [p.id]);
  });
  return { codigo: p.codigo, sesiones: filas.length };
}

module.exports = { cobroMarcar, cobroDeshacer };
