// Migraciones numeradas, solo hacia delante. Cada una se apunta en ha_esquema al terminar.
const { consulta } = require('../db');
const { conBloqueo } = require('../bloqueo');
const registro = require('../../plataforma/registro');

/** @type {[number, string[]][]} */
const MIGRACIONES = [
  [1, require('./001-base')],
  [2, require('./002-framework')]
];

async function versionEsquema() {
  const [fila] = await consulta('SELECT MAX(version) AS v FROM ha_esquema');
  return (fila && fila.v) || 0;
}

async function migrar() {
  const hecho = await conBloqueo('migrar', async () => {
    await consulta('CREATE TABLE IF NOT EXISTS ha_esquema (version INT UNSIGNED PRIMARY KEY, aplicada_en DATETIME NOT NULL)');
    const actual = await versionEsquema();
    for (const [version, ordenes] of MIGRACIONES.filter(([v]) => v > actual)) {
      for (const sql of ordenes) await consulta(sql);
      await consulta('INSERT INTO ha_esquema (version, aplicada_en) VALUES (?, UTC_TIMESTAMP())', [version]);
      registro.info('migracion', { version });
    }
    return true;
  }, 60);
  if (!hecho) throw new Error('Otra copia de Odin está migrando la base.');
}

module.exports = { migrar, versionEsquema };
