// La tarifa por hora que se aplica a cada sesión.
const { consulta } = require('../../datos/db');
const { ErrorUsuario } = require('../../plataforma/errores');
const { redondear } = require('../../plataforma/util');
const { config } = require('./ajustes');
const { vista } = require('./vista');

// Tarifa por hora de cada persona (ha_tarifa_persona). Quien trabaja con su propia empresa cobra
// la suya y, si no ha puesto ninguna, 1: la de la ficha del cliente y la general son de quien lleva
// el gestor. En el grupo general manda la del cliente; si no tiene, la de la persona y, si tampoco,
// la general de Ajustes.
const TARIFA_PROPIA_DEFECTO = 1;

async function tarifaPersona(usuario) {
  if (!usuario) return null;
  const [f] = await consulta('SELECT tarifa FROM ha_tarifa_persona WHERE usuario = ?', [usuario]);
  return f && Number(f.tarifa) > 0 ? Number(f.tarifa) : null;
}

async function tarifaPara(autor, cliente, cfg) {
  const propia = await tarifaPersona(autor);
  if ((await vista(autor)).independiente) return propia || TARIFA_PROPIA_DEFECTO;
  if (Number(cliente.tarifa_hora) > 0) return Number(cliente.tarifa_hora);
  return propia || Number(cfg.TARIFA_HORA || 0);
}

async function tarifaVer(usuario) {
  const v = await vista(usuario);
  const propia = await tarifaPersona(usuario);
  const cfg = await config();
  return {
    tarifa: propia,
    independiente: v.independiente,
    seAplica: propia || (v.independiente ? TARIFA_PROPIA_DEFECTO : Number(cfg.TARIFA_HORA || 0)),
    porDefecto: v.independiente ? TARIFA_PROPIA_DEFECTO : Number(cfg.TARIFA_HORA || 0)
  };
}

async function tarifaGuardar(usuario, valor) {
  if (valor === null || valor === '' || valor === undefined) {
    await consulta('DELETE FROM ha_tarifa_persona WHERE usuario = ?', [usuario]);
    return tarifaVer(usuario);
  }
  const t = Number(String(valor).replace(',', '.'));
  if (!(t > 0) || t > 100000) throw new ErrorUsuario('Indica una tarifa mayor que cero.', 400, 'indica_tarifa_mayor_cero');
  await consulta(
    'INSERT INTO ha_tarifa_persona (usuario, tarifa, actualizada) VALUES (?, ?, UTC_TIMESTAMP()) ON DUPLICATE KEY UPDATE tarifa = VALUES(tarifa), actualizada = UTC_TIMESTAMP()',
    [usuario, redondear(t)]
  );
  return tarifaVer(usuario);
}

module.exports = { tarifaPara, tarifaVer, tarifaGuardar };
