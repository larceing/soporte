// Graba el recorrido de una versión: node tests/contrato/grabar.js <carpeta de esa versión> <fichero>
const fs = require('fs');
const { recorrer } = require('./escenario');

const [carpeta, fichero] = process.argv.slice(2);
recorrer(carpeta, 'odin_prueba_grabar').then(r => {
  fs.writeFileSync(fichero, JSON.stringify(r, null, 1) + '\n');
  console.log(r.pasos.length + ' pasos en ' + fichero);
}).catch(e => { console.error(e); process.exit(1); });
