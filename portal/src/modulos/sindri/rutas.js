// La conexión con Sindri, donde se factura.
const { consulta } = require('../../datos/db');
const { ruta } = require('../../plataforma/util');
const fact = require('../horas');
const { soloGeneral } = require('../incidencias/servicio');
const { datosParaSindri } = require('./exportar');
const sindri = require('./sindri');

/** @param {import('express').Router} router */
function rutas(router) {
  // Emisor, clientes y tarifa en el formato que importa Sindri (Empresa → Llevar y traer datos).
  // Cada uno se lleva lo suyo: sus clientes (y los de lo que tiene por facturar) y, si trabaja con
  // su propia empresa, sin los datos de la de quien lleva el gestor.
  router.get('/exportar-sindri', ruta(async (req, res) => {
    const v = await fact.vista(req.usuario.usuario);
    const trabajos = (await sindri.trabajosPendientes()).filter(v.esMio);
    const usados = new Set(trabajos.map(t => Number(t.cliente_id)));
    const clientes = (await consulta('SELECT * FROM ha_cliente ORDER BY nombre'))
      .filter(c => (c.dueno || '') === v.mio || usados.has(Number(c.id)));
    const fecha = new Date().toISOString().slice(0, 10);
    res.set('Content-Disposition', `attachment; filename="gestor-para-sindri-${fecha}.json"`);
    res.json(datosParaSindri(await fact.configDe(req.usuario.usuario), clientes, trabajos));
  }));

  // Envío automático a Sindri: dónde está, su llave (nunca se devuelve) y cómo fue el último envío.
  router.get('/sindri', ruta(async (req, res) => {
    res.json(await sindri.estado(req.usuario.usuario));
  }));

  // La llave propia: las horas de quien la pone van a su empresa de Sindri.
  router.put('/sindri/mia', ruta(async (req, res) => {
    const b = req.body || {};
    res.json(await sindri.guardarMia(req.usuario.usuario, { llave: b.llave, quitar: b.quitar === true }));
  }));

  // Poner a otra persona a trabajar aparte (o deshacerlo). Quien ya trabaja aparte no puede.
  router.get('/sindri/aparte', ruta(async (req, res) => {
    res.json(await sindri.quienAparte(req.usuario.usuario));
  }));

  router.put('/sindri/aparte', ruta(async (req, res) => {
    await soloGeneral(req);
    const b = req.body || {};
    const hacer = b.aparte === false ? sindri.juntar : sindri.separar;
    res.json(await hacer(req.usuario.usuario, b.usuario));
  }));

  router.put('/sindri', ruta(async (req, res) => {
    await soloGeneral(req);
    const b = req.body || {};
    res.json(await sindri.guardarConexion({ url: b.url, llave: b.llave, quitar: b.quitar === true }));
  }));

  // Los servicios que se pueden elegir en una incidencia: los artículos de Sindri si está
  // conectado; si no, el catálogo del gestor.
  router.get('/sindri/servicios', ruta(async (req, res) => {
    res.json(await sindri.servicios());
  }));

  router.post('/sindri/enviar', ruta(async (req, res) => {
    await sindri.sincronizar();
    res.json(await sindri.estado(req.usuario.usuario));
  }));
}

module.exports = { rutas };
