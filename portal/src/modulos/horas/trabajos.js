// Las sesiones de trabajo y los gastos, con su tarifa: lo que luego se factura en Sindri.
// Las tablas de cobros y documentos de antes (ha_pago, ha_documento) se conservan tal cual.
const { consulta } = require('../../datos/db');
const { ErrorUsuario } = require('../../plataforma/errores');
const { diaLocal, selloLocal, esDia, redondear, texto } = require('../../plataforma/util');
const registro = require('../../plataforma/registro');
const incidencias = require('../incidencias/incidencias');
const { config } = require('./ajustes');
const { clientePorDefecto, clientePorId } = require('./clientes');
const { trabajosOcupados } = require('./ocupados');
const { horasFacturables, tramoValido, tramoTexto, horasACobrar, situacionDe } = require('./reglas');
const { tarifaPara } = require('./tarifas');
const { vista } = require('./vista');

// Cobros apuntados a mano en Horas: lo que se cobró fuera de Sindri (p. ej. con el gestor antiguo
// y no llegó al traspaso). Llevan esta marca para poder deshacerlos; los cobros de antes, no.
const MARCA_COBRO = 'Marcado como cobrado en Horas';

async function codigoLibre(prefijo, fecha) {
  const base = prefijo + '-' + selloLocal(fecha);
  for (let n = 0; ; n++) {
    const codigo = n ? base + '-' + n : base;
    const filas = await consulta(
      'SELECT 1 FROM ha_trabajo WHERE codigo = ? UNION SELECT 1 FROM ha_pago WHERE codigo = ?',
      [codigo, codigo]
    );
    if (!filas.length) return codigo;
  }
}

// Sesión de trabajo: se cobra por hora empezada (horasFacturables), con el mínimo
// configurado. inicio y fin: cuándo fue; si no
// vienen, acabó ahora y duró sus minutos. Cuenta en el día en que empezó.
async function trabajoDeTiempo({ incidenciaId, notaId, concepto, detalle, minutos, inicio, fin, autor }) {
  const cfg = await config();
  // El cliente de la incidencia; si no tiene, el de quien trabaja. Compartir la incidencia
  // comparte también a quién se cobra.
  const [inc] = incidenciaId ? await consulta('SELECT cliente_id FROM ha_incidencia WHERE id = ?', [incidenciaId]) : [];
  const [delaIncidencia] = inc && inc.cliente_id ? await consulta('SELECT * FROM ha_cliente WHERE id = ?', [inc.cliente_id]) : [];
  const cliente = delaIncidencia || await clientePorDefecto(autor || '');
  const hasta = fin ? new Date(fin) : new Date();
  const desde = inicio ? new Date(inicio) : new Date(hasta.getTime() - Number(minutos || 0) * 60000);
  const horas = horasFacturables(minutos, cfg);
  const tarifa = await tarifaPara(autor, cliente, cfg);

  await consulta(
    `INSERT INTO ha_trabajo (codigo, cliente_id, incidencia_id, nota_id, concepto, detalle, dia,
                             minutos, horas, tarifa, importe, tipo, estado, autor, inicio, fin, creado_en)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'TIEMPO', 'CERRADA', ?, ?, ?, UTC_TIMESTAMP())`,
    [await codigoLibre('SES', desde), cliente.id, incidenciaId, notaId || null, texto(concepto, 255),
      texto(detalle, 20000), diaLocal(desde), minutos, horas, tarifa, redondear(horas * tarifa), autor || null,
      desde, hasta]
  );
}

// Cambia el cliente de una incidencia: sus sesiones aún sin cobrar pasan al cliente nuevo, con la
// tarifa que les toca allí (como si se hubieran apuntado ahora), y en el siguiente envío Sindri las
// mueve de cliente. Sin cliente en la incidencia, cada sesión va al cliente por defecto de quien la
// hizo. Lo cobrado, lo que ya está en un pedido de Sindri o en una factura no se toca.
async function sesionesAlCliente(incidenciaId) {
  const [inc] = await consulta('SELECT cliente_id FROM ha_incidencia WHERE id = ?', [Number(incidenciaId) || 0]);
  if (!inc) return [];
  const filas = await consulta(
    `SELECT id, codigo, cliente_id, horas, tarifa, autor FROM ha_trabajo
      WHERE incidencia_id = ? AND tipo = 'TIEMPO' AND pago_id IS NULL AND sindri_pedido IS NULL`, [Number(incidenciaId)]);
  if (!filas.length) return [];
  const ocupados = await trabajosOcupados();
  const cfg = await config();
  const [fijo] = inc.cliente_id ? await consulta('SELECT * FROM ha_cliente WHERE id = ?', [inc.cliente_id]) : [];
  const movidas = [];
  for (const t of filas) {
    if (ocupados.has(Number(t.id))) continue;
    const cliente = fijo || await clientePorDefecto(t.autor || '').catch(() => null);
    if (!cliente || Number(cliente.id) === Number(t.cliente_id)) continue;
    const tarifa = await tarifaPara(t.autor, cliente, cfg);
    await consulta(
      'UPDATE ha_trabajo SET cliente_id = ?, tarifa = ?, importe = ? WHERE id = ? AND pago_id IS NULL AND sindri_pedido IS NULL',
      [cliente.id, tarifa, redondear(Number(t.horas) * tarifa), t.id]);
    movidas.push({ codigo: t.codigo, antes: Number(t.cliente_id), cliente: Number(cliente.id), tarifa });
  }
  return movidas;
}

// Al arrancar: las sesiones sin cobrar que se quedaron con otro cliente que el de su incidencia
// (las apuntadas antes de cambiarlo, cuando el cambio aún no las movía) pasan al de la incidencia.
async function repasarClientesDeSesiones() {
  const incs = await consulta(
    `SELECT DISTINCT t.incidencia_id AS id FROM ha_trabajo t JOIN ha_incidencia i ON i.id = t.incidencia_id
      WHERE t.tipo = 'TIEMPO' AND t.pago_id IS NULL AND t.sindri_pedido IS NULL
        AND i.cliente_id IS NOT NULL AND t.cliente_id <> i.cliente_id`);
  const movidas = [];
  for (const i of incs) movidas.push(...await sesionesAlCliente(i.id));
  if (movidas.length) registro.info('sesiones_al_cliente', { sesiones: movidas.map(m => m.codigo) });
  return movidas;
}

// Corrige una sesión de trabajo: su hora de inicio y de fin y lo que se hizo. Se recalculan el
// tiempo, las horas facturables, el importe (con la tarifa que ya tenía) y el día, y la nota de la
// incidencia cambia con ella. Lo que ya está cobrado, facturado o en un pedido de Sindri no se toca.
async function trabajoEditar(id, datos, usuario) {
  const [t] = await consulta(
    `SELECT id, tipo, cliente_id, incidencia_id, nota_id, detalle, minutos, horas, tarifa, inicio, fin, pago_id,
            sindri_pedido, sindri_empresa, autor FROM ha_trabajo WHERE id = ?`, [Number(id) || 0]);
  if (!t) throw new ErrorUsuario('Sesión no encontrada.', 404, 'sesion_no_encontrada');
  if (t.tipo !== 'TIEMPO') throw new ErrorUsuario('Solo se cambian las horas de las sesiones de trabajo.', 409, 'solo_cambian_horas_sesiones_trabajo');
  if (usuario !== undefined && !(await vista(usuario)).esMio(t)) throw new ErrorUsuario('Esa sesión no es tuya: la cambia quien la apuntó.', 403, 'sesion_no_tuya_cambia_quien');
  if (t.pago_id) throw new ErrorUsuario('No se puede cambiar una sesión ya cobrada.', 409, 'no_puede_cambiar_sesion_cobrada');
  if (t.sindri_pedido) throw new ErrorUsuario('No se puede cambiar: la sesión está en el pedido ' + t.sindri_pedido + ' de Sindri.', 409, 'no_puede_cambiar_sesion_pedido');
  const doc = (await trabajosOcupados()).get(t.id);
  if (doc) throw new ErrorUsuario('No se puede cambiar: la sesión está en ' + doc.codigo + '.', 409, 'no_puede_cambiar_sesion');

  const { inicio, fin, minutos } = tramoValido(datos.inicio, datos.fin);
  const detalle = datos.texto === undefined ? t.detalle : texto(datos.texto, 20000);
  const auto = horasFacturables(minutos, await config());
  const horas = horasACobrar(datos.horas, auto);
  const manual = horas !== auto || (datos.horas !== undefined && String(datos.horas).trim() !== '') ? horas : null;
  const importe = redondear(horas * Number(t.tarifa));

  await incidencias.enTransaccion(async con => {
    await con.query(
      'UPDATE ha_trabajo SET inicio = ?, fin = ?, minutos = ?, horas = ?, importe = ?, dia = ?, detalle = ?, horas_manual = ? WHERE id = ?',
      [inicio, fin, minutos, horas, importe, diaLocal(inicio), detalle, manual, t.id]);
    if (t.nota_id) {
      await con.query('UPDATE ha_nota SET minutos = ?, fecha = ?, texto = ? WHERE id = ?', [minutos, fin, detalle, t.nota_id]);
    }
    if (t.incidencia_id) {
      const antes = tramoTexto(t.inicio, t.fin, Number(t.minutos));
      const despues = tramoTexto(inicio, fin, minutos);
      if (antes !== despues) await incidencias.anotar(con, t.incidencia_id, 'Sesión', antes, despues);
      if (manual !== null && Number(t.horas) !== horas) await incidencias.anotar(con, t.incidencia_id, 'Horas a cobrar', String(Number(t.horas)), String(horas));
      await incidencias.tocar(con, t.incidencia_id);
    }
  });

  const [final] = await consulta('SELECT horas, importe FROM ha_trabajo WHERE id = ?', [t.id]);
  const f = final || { horas, importe };
  return { id: t.id, incidenciaId: t.incidencia_id, minutos, horas: Number(f.horas), importe: Number(f.importe) };
}

async function gastoCrear(datos, autor) {
  const concepto = texto(datos.concepto, 255);
  const importe = Number(String(datos.importe || '').replace(',', '.'));
  if (!concepto) throw new ErrorUsuario('Indica el concepto.', 400, 'indica_concepto');
  if (!importe || importe <= 0) throw new ErrorUsuario('Indica un importe mayor que cero.', 400, 'indica_importe_mayor_cero');

  const cliente = await clientePorId(datos.clienteId, autor || '');
  const dia = esDia(datos.dia) ? datos.dia : diaLocal();

  await consulta(
    `INSERT INTO ha_trabajo (codigo, cliente_id, concepto, detalle, dia, importe, tipo, estado, autor, creado_en)
     VALUES (?, ?, ?, ?, ?, ?, 'UNICO', 'CERRADA', ?, UTC_TIMESTAMP())`,
    [await codigoLibre('COB'), cliente.id, concepto, texto(datos.detalle, 20000), dia, redondear(importe), autor || null]
  );
}

// usuario: solo lo que ve esa persona. Sin usuario, todo (uso interno).
async function trabajos(filtros, usuario) {
  const donde = [];
  const params = [];

  if (esDia(filtros.desde)) { donde.push('t.dia >= ?'); params.push(filtros.desde); }
  if (esDia(filtros.hasta)) { donde.push('t.dia <= ?'); params.push(filtros.hasta); }
  if (filtros.incidenciaId) { donde.push('t.incidencia_id = ?'); params.push(Number(filtros.incidenciaId)); }
  if (Number(filtros.clienteId) > 0) { donde.push('t.cliente_id = ?'); params.push(Number(filtros.clienteId)); }
  if (filtros.cobro === 'PENDIENTE') donde.push("t.pago_id IS NULL AND t.estado = 'CERRADA' AND t.sindri_pedido IS NULL");
  if (filtros.cobro === 'SINDRI') donde.push('t.sindri_pedido IS NOT NULL');
  if (filtros.cobro === 'COBRADO') donde.push('t.pago_id IS NOT NULL');
  if (filtros.cobro === 'NO_COBRAR') donde.push("t.estado = 'NO_COBRAR'");
  if (filtros.q) {
    donde.push('(t.concepto LIKE ? OR t.detalle LIKE ? OR t.codigo LIKE ?)');
    const patron = '%' + String(filtros.q).slice(0, 100) + '%';
    params.push(patron, patron, patron);
  }

  const filas = await consulta(
    `SELECT t.id, t.codigo, t.incidencia_id AS incidenciaId, t.concepto, t.detalle, t.dia, t.minutos,
            t.horas, t.horas_manual AS horasManual, t.tarifa, t.importe, t.tipo, t.estado, t.inicio, t.fin, t.pago_id AS pagoId, t.sindri_pedido AS sindriPedido,
            t.sindri_empresa, t.autor, c.nombre AS cliente, p.codigo AS pagoCodigo,
            (p.observaciones LIKE '${MARCA_COBRO}%') AS cobroDeshacible
       FROM ha_trabajo t JOIN ha_cliente c ON c.id = t.cliente_id
       LEFT JOIN ha_pago p ON p.id = t.pago_id
      ${donde.length ? 'WHERE ' + donde.join(' AND ') : ''}
      ORDER BY t.dia DESC, t.id DESC`,
    params
  );

  const ocupados = await trabajosOcupados();
  const v = usuario !== undefined ? await vista(usuario) : null;
  return filas
    .filter(f => !v || v.ve(f))
    .map(({ sindri_empresa, ...f }) => ({ ...f, cobroDeshacible: Boolean(Number(f.cobroDeshacible)), deOtro: Boolean(v && !v.esMio({ ...f, sindri_empresa })), situacion: situacionDe(f, ocupados.get(Number(f.id))) }));
}

async function trabajoEstado(id, estado, usuario) {
  if (['CERRADA', 'NO_COBRAR'].indexOf(estado) === -1) throw new ErrorUsuario('Estado no válido.', 400, 'estado_no_valido');

  const [trabajo] = await consulta('SELECT id, tipo, cliente_id, pago_id, sindri_pedido, sindri_empresa, autor FROM ha_trabajo WHERE id = ?', [Number(id) || 0]);
  if (!trabajo) throw new ErrorUsuario('Trabajo no encontrado.', 404, 'trabajo_no_encontrado');
  // Lo de otro, aunque te deje verlo, solo lo cambia él.
  if (usuario !== undefined && !(await vista(usuario)).esMio(trabajo)) throw new ErrorUsuario('Ese trabajo no es tuyo.', 403, 'trabajo_no_tuyo');
  if (trabajo.pago_id) throw new ErrorUsuario('No se puede cambiar un trabajo ya cobrado.', 409, 'no_puede_cambiar_trabajo_cobrado');
  if (trabajo.sindri_pedido) throw new ErrorUsuario('No se puede cambiar: el trabajo está en el pedido ' + trabajo.sindri_pedido + ' de Sindri.', 409, 'no_puede_cambiar_trabajo_pedido');

  const doc = (await trabajosOcupados()).get(trabajo.id);
  if (doc) throw new ErrorUsuario('No se puede cambiar: el trabajo está en ' + doc.codigo + '.', 409, 'no_puede_cambiar_trabajo');

  await consulta('UPDATE ha_trabajo SET estado = ? WHERE id = ?', [estado, trabajo.id]);
}

module.exports = { MARCA_COBRO, codigoLibre, trabajoDeTiempo, sesionesAlCliente, repasarClientesDeSesiones, trabajoEditar, gastoCrear, trabajos, trabajoEstado };
