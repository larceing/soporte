// La tarifa general, la moneda, el mínimo de horas y los impuestos con que se da de alta en Sindri.
const { consulta } = require('../../datos/db');
const { texto } = require('../../plataforma/util');
const { vista } = require('./vista');

const CONFIG_DEFECTO = {
  TARIFA_HORA: '15',
  MONEDA: '€',
  HORAS_MINIMAS: '1',
  // El IVA y la retención con que se dan de alta los servicios y los clientes en Sindri.
  IVA: '0',
  IRPF: '0'
};

async function config() {
  const filas = await consulta('SELECT clave, valor FROM ha_config');
  const mapa = { ...CONFIG_DEFECTO };
  // Las conexiones con Sindri y Tareas (sus llaves) no salen de aquí: src/sindri.js y src/tareas.js.
  filas.forEach(f => { if (!f.clave.startsWith('SINDRI_') && !f.clave.startsWith('TAREAS_')) mapa[f.clave] = f.valor; });
  return mapa;
}

// La configuración que ve una persona: los datos del emisor son de la empresa de quien lleva el
// gestor, y quien trabaja con la suya propia no los ve ni se los lleva.
async function configDe(usuario) {
  const cfg = await config();
  if (!(await vista(usuario)).independiente) return cfg;
  return Object.fromEntries(Object.entries(cfg).filter(([clave]) => clave in CONFIG_DEFECTO));
}

async function configGuardar(datos) {
  for (const clave of Object.keys(CONFIG_DEFECTO)) {
    if (datos[clave] === undefined) continue;
    await consulta(
      'INSERT INTO ha_config (clave, valor) VALUES (?, ?) ON DUPLICATE KEY UPDATE valor = VALUES(valor)',
      [clave, texto(datos[clave], 2000)]
    );
  }
  return config();
}

module.exports = { config, configDe, configGuardar };
