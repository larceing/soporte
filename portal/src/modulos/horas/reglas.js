// Las reglas de cobro, sin base de datos: cuántas horas se cobran, qué sesiones valen y en qué punto
// de la facturación está cada trabajo.
const { ErrorUsuario } = require('../../plataforma/errores');
const { diaLocal } = require('../../plataforma/util');

// Cada sesión se cobra por hora empezada, contada por minutos reales: de 1 a 59 min es 1 h, de 60
// a 119 min son 2 h, de 120 a 179 min son 3 h… (4 h 25 min son 5 h). Con el mínimo de Ajustes.
// Vale desde el 13/11/2026 para las sesiones nuevas y las que se corrigen: las que ya estaban
// apuntadas conservan sus horas (lo decidió Luis), así que no se recalcula nada en bloque.
function horasPorMinutos(minutos) {
  const m = Math.round(Number(minutos) || 0);
  return m > 0 ? Math.floor(m / 60) + 1 : 0;
}

function horasFacturables(minutos, cfg) {
  return Math.max(Number(cfg.HORAS_MINIMAS || 1), horasPorMinutos(minutos));
}

// Hora de inicio y fin de una sesión, tal como llegan de la pantalla (instantes ISO). Una sesión
// dura de 1 minuto a 24 horas y no acaba en el futuro.
const MAX_SESION_MIN = 24 * 60;

function tramoValido(inicio, fin) {
  const a = new Date(inicio || '');
  const b = new Date(fin || '');
  if (isNaN(a.getTime()) || isNaN(b.getTime())) throw new ErrorUsuario('Indica la hora de inicio y la de fin.', 400, 'indica_hora_inicio_fin');
  a.setSeconds(0, 0);
  b.setSeconds(0, 0);
  const minutos = Math.round((b.getTime() - a.getTime()) / 60000);
  if (minutos < 1) throw new ErrorUsuario('La hora de fin tiene que ser posterior a la de inicio.', 400, 'hora_fin_tiene_ser_posterior');
  if (minutos > MAX_SESION_MIN) throw new ErrorUsuario('Una sesión no puede superar las 24 horas. Si trabajaste dos días, apunta dos sesiones.', 400, 'sesion_no_puede_superar_24');
  if (b.getTime() > Date.now() + 5 * 60000) throw new ErrorUsuario('La sesión no puede acabar en el futuro.', 400, 'sesion_no_puede_acabar_futuro');
  return { inicio: a, fin: b, minutos };
}

// '26/10/2026 09:45 – 27/10/2026 02:00 (16 h 15 min)', en hora de España, para el historial.
function tramoTexto(inicio, fin, minutos) {
  const f = new Intl.DateTimeFormat('es-ES', {
    timeZone: 'Europe/Madrid', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit'
  });
  const h = Math.floor(minutos / 60);
  const duracion = (h ? h + ' h ' : '') + (minutos % 60) + ' min';
  return (inicio ? f.format(new Date(inicio)) + ' – ' : '') + (fin ? f.format(new Date(fin)) : '') + ' (' + duracion + ')';
}

// Horas a cobrar puestas a mano al corregir una sesión (p. ej. un recargo por franja). Vacío: las
// que salen solas.
function horasACobrar(valor, auto) {
  if (valor === undefined || valor === null || String(valor).trim() === '') return auto;
  const h = Number(String(valor).replace(',', '.'));
  if (!Number.isFinite(h) || h <= 0 || h > 48) throw new ErrorUsuario('Las horas a cobrar van de 0,25 a 48.', 400, 'horas_cobrar_van_0_25');
  const redondeadas = Math.round(h * 4) / 4;
  if (redondeadas <= 0) throw new ErrorUsuario('Las horas a cobrar van de 0,25 a 48.', 400, 'horas_cobrar_van_0_25');
  return redondeadas;
}

// 'AAAA-MM-DD' de un DATE de la base (llega como fecha o texto).
function diaDe(valor) {
  if (!valor) return '';
  if (valor instanceof Date) return diaLocal(valor);
  const m = /^(\d{4}-\d{2}-\d{2})/.exec(String(valor));
  return m ? m[1] : '';
}

// En qué punto de la facturación está un trabajo. Lo cobrado o facturado antes en el gestor y lo
// que ya está en un pedido de Sindri no se puede tocar.
function situacionDe(trabajo, doc) {
  if (trabajo.pagoId) return { clave: 'COBRADO', texto: 'Cobrado' + (doc ? ' · ' + doc.codigo : '') };
  if (doc) return { clave: 'FACTURADO', texto: 'Facturado ' + doc.codigo };
  if (trabajo.sindriPedido) return { clave: 'SINDRI', texto: 'En pedido Sindri ' + trabajo.sindriPedido };
  if (trabajo.estado === 'NO_COBRAR') return { clave: 'NO_COBRAR', texto: 'No se factura' };
  return { clave: 'PENDIENTE', texto: 'Pendiente' };
}

module.exports = { horasPorMinutos, horasFacturables, MAX_SESION_MIN, tramoValido, tramoTexto, horasACobrar, diaDe, situacionDe };
