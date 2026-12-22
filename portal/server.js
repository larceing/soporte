// Arranque de Odin: configuración, base de datos, servidor web y trabajos de fondo.
const config = require('./src/config');
const registro = require('./src/plataforma/registro');

async function arrancar() {
  config.comprobar();
  const { migrar } = require('./src/datos/migraciones');
  const auth = require('./src/modulos/cuenta/cuenta');

  // La base de datos puede tardar unos segundos en aceptar conexiones.
  for (let intento = 1; ; intento++) {
    try {
      await migrar();
      break;
    } catch (e) {
      if (intento >= 30) throw e;
      registro.aviso('esperando_base', { intento, motivo: e.message });
      await new Promise(r => setTimeout(r, 2000));
    }
  }

  await require('./src/modulos/mantis/copiar').alArrancar();
  await auth.asegurarAdmin();
  // Sesiones que se quedaron con el cliente de antes de cambiarlo en su incidencia.
  await require('./src/modulos/horas').repasarClientesDeSesiones().catch(e => registro.error('repaso_clientes', { motivo: e.message }));
  await auth.asegurarEmailAdmin();

  const puerto = Number(process.env.PORT) || 3000;
  const servidor = require('./src/app').crear().listen(puerto, () => registro.info('arrancado', { puerto, version: config.VERSION }));
  require('./src/modulos/correo/resumen').programar();
  require('./src/modulos/sindri/sindri').arrancar();
  require('./src/modulos/tareas/tareas').arrancar();

  // Al parar, se terminan las peticiones en curso.
  process.on('SIGTERM', () => {
    servidor.close(() => process.exit(0));
    setTimeout(() => process.exit(0), 8000).unref();
  });
}

arrancar().catch(e => {
  registro.error('no_arranca', { motivo: e.message, pila: e.stack });
  process.exit(1);
});
