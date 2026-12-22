// Horas y gastos de cada trabajo, con su tarifa: lo que luego se factura en Sindri. Aquí no se
// emiten documentos. Lo que usan los demás módulos sale de este fichero.
module.exports = {
  ...require('./reglas'),
  ...require('./ajustes'),
  ...require('./vista'),
  ...require('./clientes'),
  ...require('./tarifas'),
  ...require('./ocupados'),
  ...require('./trabajos'),
  ...require('./cobros'),
  ...require('./resumen')
};
