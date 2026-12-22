// Pruebas de cambiar el cliente de una incidencia: sus sesiones sin cobrar pasan al cliente nuevo,
// con su tarifa (src/facturacion.js, sesionesAlCliente y repasarClientesDeSesiones).
// Sin base de datos: una en memoria.
//   node portal/src/modulos/horas/cliente-sesiones.test.js
const assert = require('assert');
const path = require('path');

const clientes = [
  { id: 1, nombre: 'Calzados Pico Pico', tarifa_hora: 45, activo: 1, dueno: '' },
  { id: 2, nombre: 'Multiforte', tarifa_hora: 15, activo: 1, dueno: '' }
];
const incidencias = [{ id: 10, cliente_id: 2 }, { id: 11, cliente_id: 1 }];
const trabajos = [
  // Apuntada cuando la incidencia era de Pico Pico; luego se cambió a Multiforte.
  { id: 1, codigo: 'SES-A', tipo: 'TIEMPO', incidencia_id: 10, cliente_id: 1, horas: 4, tarifa: 45, importe: 180, pago_id: null, sindri_pedido: null, autor: 'luis' },
  // Ya cobrada y ya en un pedido de Sindri: no se tocan.
  { id: 2, codigo: 'SES-B', tipo: 'TIEMPO', incidencia_id: 10, cliente_id: 1, horas: 2, tarifa: 45, importe: 90, pago_id: 5, sindri_pedido: null, autor: 'luis' },
  { id: 3, codigo: 'SES-C', tipo: 'TIEMPO', incidencia_id: 10, cliente_id: 1, horas: 1, tarifa: 45, importe: 45, pago_id: null, sindri_pedido: 'PV-1', autor: 'luis' },
  // Bien puesta: no cambia.
  { id: 4, codigo: 'SES-D', tipo: 'TIEMPO', incidencia_id: 11, cliente_id: 1, horas: 1, tarifa: 45, importe: 45, pago_id: null, sindri_pedido: null, autor: 'luis' }
];
const config = new Map([['TARIFA_HORA', '30'], ['HORAS_MINIMAS', '1']]);

async function consulta(sql, p = []) {
  if (/FROM ha_config/.test(sql)) return [...config].map(([clave, valor]) => ({ clave, valor }));
  if (/SELECT usuario FROM ha_sindri_persona/.test(sql)) return [];
  if (/SELECT dueno, que FROM ha_compartir/.test(sql)) return [];
  if (/FROM ha_tarifa_persona/.test(sql)) return [];
  if (/FROM ha_documento/.test(sql)) return [];
  if (/SELECT cliente_id FROM ha_incidencia WHERE id = \?/.test(sql)) return incidencias.filter(i => i.id === p[0]);
  if (/SELECT \* FROM ha_cliente WHERE id = \?/.test(sql)) return clientes.filter(c => c.id === Number(p[0]));
  if (/SELECT \* FROM ha_cliente WHERE activo = 1/.test(sql)) return clientes;
  if (/SELECT DISTINCT t.incidencia_id/.test(sql)) {
    const ids = new Set(trabajos.filter(t => t.tipo === 'TIEMPO' && !t.pago_id && !t.sindri_pedido &&
      incidencias.some(i => i.id === t.incidencia_id && i.cliente_id && i.cliente_id !== t.cliente_id)).map(t => t.incidencia_id));
    return [...ids].map(id => ({ id }));
  }
  if (/FROM ha_trabajo\s+WHERE incidencia_id = \?/.test(sql)) {
    return trabajos.filter(t => t.incidencia_id === p[0] && t.tipo === 'TIEMPO' && !t.pago_id && !t.sindri_pedido).map(t => ({ ...t }));
  }
  if (/^UPDATE ha_trabajo SET cliente_id = \?, tarifa = \?, importe = \?/.test(sql)) {
    const t = trabajos.find(x => x.id === p[3] && !x.pago_id && !x.sindri_pedido);
    if (t) Object.assign(t, { cliente_id: p[0], tarifa: p[1], importe: p[2] });
    return [];
  }
  throw new Error('Consulta no prevista: ' + sql);
}
require.cache[path.join(__dirname, '../../datos/db.js')] = { id: 'db', loaded: true, exports: { consulta, pool: {} } };
require.cache[path.join(__dirname, '../../datos/bloqueo.js')] = /** @type {any} */ ({ id: 'bloqueo', loaded: true, exports: { conBloqueo: (n, hacer) => hacer() } });

const fact = require('../horas');
const log = console.log;

(async () => {
  console.log = () => {};
  const movidas = await fact.repasarClientesDeSesiones();
  console.log = log;
  assert.deepStrictEqual(movidas.map(m => m.codigo), ['SES-A']);
  const a = trabajos[0];
  assert.strictEqual(a.cliente_id, 2, 'pasa a Multiforte');
  assert.strictEqual(a.tarifa, 15, 'con la tarifa de Multiforte');
  assert.strictEqual(a.importe, 60, '4 h x 15');
  assert.strictEqual(trabajos[1].cliente_id, 1, 'lo cobrado no se toca');
  assert.strictEqual(trabajos[2].cliente_id, 1, 'lo que está en un pedido de Sindri no se toca');
  assert.strictEqual(trabajos[3].cliente_id, 1, 'lo bien puesto no cambia');

  // Repetirlo no hace nada.
  assert.deepStrictEqual(await fact.repasarClientesDeSesiones(), []);

  // Cambiar el cliente de la incidencia mueve sus sesiones sin cobrar.
  incidencias[1].cliente_id = 2;
  const otra = await fact.sesionesAlCliente(11);
  assert.deepStrictEqual(otra.map(m => [m.codigo, m.cliente, m.tarifa]), [['SES-D', 2, 15]]);
  assert.strictEqual(trabajos[3].importe, 15);

  // Sin cliente en la incidencia: al cliente por defecto de quien la hizo (el primero, Pico Pico).
  incidencias[1].cliente_id = null;
  await fact.sesionesAlCliente(11);
  assert.strictEqual(trabajos[3].cliente_id, 1);
  assert.strictEqual(trabajos[3].tarifa, 45);

  console.log('cliente-sesiones: todo bien');
})().catch(e => { console.error(e); process.exit(1); });
