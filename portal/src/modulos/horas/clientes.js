// Los clientes a los que se cobra.
const { consulta } = require('../../datos/db');
const { ErrorUsuario } = require('../../plataforma/errores');
const { texto } = require('../../plataforma/util');
const { vista } = require('./vista');

// usuario: los clientes que ve esa persona (los de su grupo y los que le compartan). Sin usuario,
// todos (uso interno). Cada fila dice si es de otro (deOtro): se usa, pero no se cambia.
async function clientes(usuario) {
  const todos = await consulta('SELECT * FROM ha_cliente WHERE activo = 1 ORDER BY nombre');
  if (usuario === undefined) return todos;
  const v = await vista(usuario);
  return todos.filter(c => v.veDe('clientes', c.dueno)).map(c => ({ ...c, deOtro: (c.dueno || '') !== v.mio }));
}

// El cliente de un trabajo nuevo: el primero de su grupo; si no tiene, el primero que le compartan.
async function clientePorDefecto(usuario) {
  const lista = await clientes(usuario);
  const v = usuario !== undefined ? await vista(usuario) : null;
  const propio = v ? lista.find(c => (c.dueno || '') === v.mio) : null;
  if (!lista.length) throw new ErrorUsuario('Da de alta un cliente en Ajustes antes de registrar trabajo.', 400, 'da_alta_cliente_ajustes_antes');
  return propio || lista[0];
}

async function clientePorId(id, usuario) {
  if (!id) return clientePorDefecto(usuario);
  const filas = await consulta('SELECT * FROM ha_cliente WHERE id = ?', [Number(id)]);
  if (!filas.length) throw new ErrorUsuario('Cliente no encontrado.', 404, 'cliente_no_encontrado');
  if (usuario !== undefined && !(await vista(usuario)).veDe('clientes', filas[0].dueno)) throw new ErrorUsuario('Cliente no encontrado.', 404, 'cliente_no_encontrado');
  return filas[0];
}

async function clienteGuardar(datos, usuario) {
  const v = await vista(usuario);
  const nombre = texto(datos.nombre, 120);
  if (!nombre) throw new ErrorUsuario('Indica el nombre del cliente.', 400, 'indica_nombre_cliente');

  const tarifa = datos.tarifa_hora === '' || datos.tarifa_hora == null ? null : Number(datos.tarifa_hora);
  const valores = [
    nombre, texto(datos.razon_social, 200), texto(datos.nif, 32), texto(datos.direccion, 1000),
    tarifa > 0 ? tarifa : null, texto(datos.telefono, 64), texto(datos.email, 200),
    texto(datos.contacto, 200), texto(datos.notas, 4000)
  ];

  if (datos.id) {
    const [antes] = await consulta('SELECT dueno FROM ha_cliente WHERE id = ?', [Number(datos.id)]);
    if (!antes || (antes.dueno || '') !== v.mio) throw new ErrorUsuario('Ese cliente no es tuyo: lo cambia quien lo dio de alta.', 403, 'cliente_no_tuyo_cambia_quien');
    await consulta(
      `UPDATE ha_cliente SET nombre = ?, razon_social = ?, nif = ?, direccion = ?, tarifa_hora = ?,
              telefono = ?, email = ?, contacto = ?, notas = ? WHERE id = ?`,
      [...valores, Number(datos.id)]
    );
  } else {
    const [ya] = await consulta('SELECT id FROM ha_cliente WHERE nombre = ?', [nombre]);
    if (ya) throw new ErrorUsuario('Ya hay un cliente con ese nombre. Si es de otra persona, pídele que te lo comparta.', 409, 'hay_cliente_nombre_si_otra');
    await consulta(
      `INSERT INTO ha_cliente (nombre, razon_social, nif, direccion, tarifa_hora, telefono, email, contacto, notas, dueno)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [...valores, v.mio]
    );
  }
  return clientes(usuario);
}

module.exports = { clientes, clientePorDefecto, clientePorId, clienteGuardar };
