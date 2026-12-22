// Correo escrito a mano.
const { consulta } = require('../../datos/db');
const { ErrorUsuario } = require('../../plataforma/errores');
const { ruta, texto } = require('../../plataforma/util');
const incidencias = require('../incidencias/incidencias');
const { accesoIncidencia } = require('../incidencias/servicio');
const correo = require('./correo');

// Valida lo que llega de la pantalla de redacción y lo deja listo para enviar.
function correoDe(cuerpo, exigirDestino) {
  const para = String(cuerpo.para || '').split(/[,;\s]+/).map(p => p.trim()).filter(p => p);
  const asunto = texto(cuerpo.asunto, 200);
  const mensaje = texto(cuerpo.mensaje, 20000);
  const botonUrl = texto(cuerpo.botonUrl, 500);

  if (exigirDestino) {
    if (!para.length) throw new ErrorUsuario('Indica al menos un destinatario.', 400, 'indica_menos_destinatario');
    if (para.length > 10) throw new ErrorUsuario('Como máximo 10 destinatarios por correo.', 400, 'como_maximo_10_destinatarios_correo');
    const malo = para.find(p => !correo.emailValido(p));
    if (malo) throw new ErrorUsuario('Esta dirección no es válida: ' + malo, 400, 'direccion_no_valida');
    if (!asunto) throw new ErrorUsuario('Escribe el asunto.', 400, 'escribe_asunto');
    if (!mensaje) throw new ErrorUsuario('Escribe el mensaje.', 400, 'escribe_mensaje');
  }
  if (botonUrl && !/^https?:\/\//i.test(botonUrl)) throw new ErrorUsuario('El enlace del botón debe empezar por http:// o https://', 400, 'enlace_boton_debe_empezar_http');

  return {
    para: para,
    asunto: asunto,
    mensaje: mensaje,
    boton: botonUrl ? { url: botonUrl, texto: texto(cuerpo.botonTexto, 60) || 'Abrir' } : null
  };
}

/** @param {import('express').Router} router */
function rutas(router) {
  router.post('/correo/vista', ruta(async (req, res) => {
    const c = correoDe(req.body || {}, false);
    res.json({ html: await correo.htmlPersonal({ asunto: c.asunto || 'Asunto', mensaje: c.mensaje || 'Escribe aquí tu mensaje.', boton: c.boton }) });
  }));

  router.post('/correo/enviar', ruta(async (req, res) => {
    const c = correoDe(req.body || {}, true);

    // Si va ligado a una incidencia, tiene que existir antes de enviar nada.
    if (req.body.incidenciaId) await accesoIncidencia(req, req.body.incidenciaId);
    const incidenciaId = req.body.incidenciaId ? (await incidencias.obtener(req.body.incidenciaId)).id : null;

    const resultado = await correo.personal(c);
    if (!resultado.enviado) throw new ErrorUsuario(resultado.motivo, 502, 'correo_no_enviado');

    await consulta(
      'INSERT INTO ha_correo (usuario_id, incidencia_id, para, asunto, mensaje, enviado_en) VALUES (?, ?, ?, ?, ?, UTC_TIMESTAMP())',
      [req.usuario.id, incidenciaId, c.para.join(', '), c.asunto, c.mensaje]
    );

    // El correo queda anotado en la incidencia como parte de su documentación.
    let anotado = true;
    if (incidenciaId) {
      try {
        await incidencias.anadirNota(incidenciaId, {
          texto: 'Correo enviado a ' + c.para.join(', ') + '\nAsunto: ' + c.asunto + '\n\n' + c.mensaje,
          minutos: 0,
          autor: req.usuario.usuario
        });
      } catch (e) {
        anotado = false;
      }
    }

    res.status(201).json({ ok: true, para: c.para, anotado: anotado });
  }));

  router.get('/correo/enviados', ruta(async (req, res) => {
    res.json(await consulta(
      `SELECT id, incidencia_id AS incidenciaId, adjunto, para, asunto, mensaje, enviado_en AS enviadoEn
         FROM ha_correo WHERE usuario_id = ? ORDER BY id DESC LIMIT 100`,
      [req.usuario.id]
    ));
  }));
}

module.exports = { rutas };
