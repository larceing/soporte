// Las facturas de cuando el gestor facturaba (ha_documento): solo se leen.
const { consulta } = require('../../datos/db');

function datosDe(doc) {
  try {
    return JSON.parse(doc.datos_json || '{}');
  } catch (e) {
    return {};
  }
}

// Trabajos que están en una factura emitida antes, cuando el gestor facturaba: no se vuelven a
// facturar. Las proformas no cuentan: no eran facturas.
async function trabajosOcupados() {
  const docs = await consulta(
    "SELECT codigo, tipo, datos_json FROM ha_documento WHERE tipo = 'FACTURA' AND estado IN ('EMITIDA', 'COBRADA')"
  );
  const ocupados = new Map();
  docs.forEach(doc => (datosDe(doc).lineas || []).forEach(l => {
    ocupados.set(Number(l.id), { codigo: doc.codigo, tipo: doc.tipo });
  }));
  return ocupados;
}

module.exports = { trabajosOcupados };
