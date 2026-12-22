// La cuenta de quien ha entrado.
const { ErrorUsuario } = require('../../plataforma/errores');
const { ruta } = require('../../plataforma/util');
const resumen = require('../correo/resumen');
const auth = require('./cuenta');

/** @param {import('express').Router} router */
function rutas(router) {
  router.get('/yo', ruta(async (req, res) => {
    res.json({ usuario: req.usuario.usuario, rol: req.usuario.rol });
  }));

  router.get('/cuenta', ruta(async (req, res) => {
    res.json(await auth.cuenta(req));
  }));

  router.put('/cuenta/email', ruta(async (req, res) => {
    res.json(await auth.guardarEmail(req, req.body.email));
  }));

  router.post('/cuenta/correo-prueba', ruta(async (req, res) => {
    res.json(await auth.correoDePrueba(req));
  }));

  // Envía ahora el resumen mensual al correo de la cuenta.
  router.post('/cuenta/resumen', ruta(async (req, res) => {
    const datos = await auth.cuenta(req);
    if (!datos.email) throw new ErrorUsuario('Guarda antes un correo en tu cuenta.', 400, 'guarda_antes_correo_cuenta');

    const resultado = await resumen.enviar(datos.email, req.usuario.usuario);
    if (!resultado.enviado) throw new ErrorUsuario(resultado.motivo, 502, 'correo_no_enviado');
    res.json({ ok: true, para: datos.email });
  }));

  router.post('/cuenta/clave', ruta(async (req, res) => {
    await auth.cambiarClave(req, String(req.body.actual || ''), String(req.body.nueva || ''));
    res.json({ ok: true });
  }));
}

module.exports = { rutas };
