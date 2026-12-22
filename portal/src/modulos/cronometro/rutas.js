// El cronómetro: uno por persona, sobre una incidencia.
const { consulta } = require('../../datos/db');
const { ErrorUsuario } = require('../../plataforma/errores');
const { ruta, texto } = require('../../plataforma/util');
const fact = require('../horas');
const incidencias = require('../incidencias/incidencias');
const { accesoIncidencia, conSesiones, cronometroDe, registrarNota } = require('../incidencias/servicio');

/** @param {import('express').Router} router */
function rutas(router) {
  router.get('/cronometro', ruta(async (req, res) => {
    res.json(await cronometroDe(req.usuario.id));
  }));

  router.post('/cronometro/iniciar', ruta(async (req, res) => {
    if (await cronometroDe(req.usuario.id)) {
      throw new ErrorUsuario('Ya hay un cronómetro en marcha. Páralo antes de empezar otro.', 409, 'hay_cronometro_marcha_paralo_antes');
    }

    await accesoIncidencia(req, req.body.incidenciaId);
    let incidencia = await incidencias.obtener(req.body.incidenciaId);
    if (!incidencia.abierta) {
      throw new ErrorUsuario('La incidencia está ' + incidencia.estadoTexto.toLowerCase() +
        '. Reábrela para seguir trabajando en ella.', 409, 'incidencia_reabrela_seguir_trabajando_ella');
    }
    // Empezar a trabajar en una incidencia nueva la pone en curso.
    if (incidencia.estado === 'new') {
      incidencia = await incidencias.actualizar(incidencia.id, { estado: 'assigned' });
    }

    await consulta(
      'INSERT INTO ha_cronometro (usuario_id, incidencia_id, titulo, inicio) VALUES (?, ?, ?, UTC_TIMESTAMP())',
      [req.usuario.id, incidencia.id, incidencia.titulo.slice(0, 255)]
    );
    res.status(201).json(await cronometroDe(req.usuario.id));
  }));

  // Parar guarda el tiempo como nota de la incidencia: es la sesión de trabajo.
  router.post('/cronometro/parar', ruta(async (req, res) => {
    const activo = await cronometroDe(req.usuario.id);
    if (!activo) throw new ErrorUsuario('No hay ningún cronómetro en marcha.', 409, 'no_hay_ningun_cronometro_marcha');

    // Un cronómetro olvidado no puede generar una sesión de días: se limita a
    // 24 horas y se avisa para que se corrija a mano si hace falta.
    const reales = Math.max(1, Math.ceil((Date.now() - new Date(activo.inicio).getTime()) / 60000));
    const minutos = Math.min(reales, fact.MAX_SESION_MIN);
    const inicio = new Date(activo.inicio);
    const tramo = { inicio: inicio, fin: new Date(inicio.getTime() + minutos * 60000) };

    let incidencia;
    try {
      incidencia = await registrarNota(activo.incidenciaId, texto(req.body.texto, 20000), minutos, req.usuario.usuario, tramo);
    } catch (err) {
      // Si la incidencia ya no existe o se cerró por otro lado, el cronómetro
      // no debe quedarse bloqueado para siempre.
      if (err.status === 404 || err.status === 409) {
        await consulta('DELETE FROM ha_cronometro WHERE usuario_id = ?', [req.usuario.id]);
        throw new ErrorUsuario('No se ha podido guardar el tiempo (' + minutos + ' min): ' + err.message +
          ' El cronómetro se ha detenido.', 409, 'no_ha_podido_guardar_tiempo');
      }
      throw err;
    }

    await consulta('DELETE FROM ha_cronometro WHERE usuario_id = ?', [req.usuario.id]);
    res.json({ minutos: minutos, recortado: reales > minutos, incidencia: await conSesiones(incidencia, req.usuario.usuario) });
  }));

  router.post('/cronometro/descartar', ruta(async (req, res) => {
    await consulta('DELETE FROM ha_cronometro WHERE usuario_id = ?', [req.usuario.id]);
    res.json({ ok: true });
  }));
}

module.exports = { rutas };
