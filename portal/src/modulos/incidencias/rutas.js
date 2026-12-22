// Incidencias: seguimiento, notas y ficheros.
const { consulta } = require('../../datos/db');
const { ErrorUsuario } = require('../../plataforma/errores');
const { esDia, ruta, texto } = require('../../plataforma/util');
const fact = require('../horas');
const incidencias = require('./incidencias');
const { accesoIncidencia, conSesiones, cronometroDe, registrarNota } = require('./servicio');

const TIPOS = ['Incidencia', 'Petición'];
const MAX_ADJUNTO = 10 * 1024 * 1024;
const elegibles = lista => lista.filter(x => x.elegible).map(x => x.nombre);

/** @param {import('express').Router} router */
function rutas(router) {
  router.get('/catalogo', ruta(async (req, res) => {
    res.json({ tipos: TIPOS, estados: incidencias.ESTADOS, prioridades: incidencias.PRIORIDADES });
  }));

  // Cada uno ve las incidencias de su grupo y las que le compartan (src/facturacion.js, vista).
  router.get('/incidencias', ruta(async (req, res) => {
    const v = await fact.vista(req.usuario.usuario);
    res.json((await incidencias.listar()).filter(i => v.veDe('incidencias', i.dueno)));
  }));

  router.all(['/incidencias/:id', '/incidencias/:id/*'], (req, res, next) => {
    accesoIncidencia(req, req.params.id).then(() => next(), next);
  });

  router.post('/incidencias', ruta(async (req, res) => {
    const tipo = TIPOS.includes(req.body.tipo) ? req.body.tipo : TIPOS[0];
    const titulo = texto(req.body.titulo, 120);
    if (!titulo) throw new ErrorUsuario('Escribe un título.', 400, 'escribe_titulo');

    const prioridad = req.body.prioridad || 'normal';
    if (!elegibles(incidencias.PRIORIDADES).includes(prioridad)) throw new ErrorUsuario('Prioridad no válida.', 400, 'prioridad_no_valida');
    if (req.body.limite && !esDia(req.body.limite)) throw new ErrorUsuario('Fecha límite no válida.', 400, 'fecha_limite_no_valida');

    res.status(201).json(await conSesiones(await incidencias.crear({
      tipo: tipo,
      titulo: titulo,
      descripcion: texto(req.body.descripcion, 20000),
      prioridad: prioridad,
      limite: req.body.limite || '',
      autor: req.usuario.usuario,
      dueno: (await fact.vista(req.usuario.usuario)).mio,
      clienteId: req.body.clienteId ? (await fact.clientePorId(req.body.clienteId, req.usuario.usuario)).id : null
    }), req.usuario.usuario));
  }));

  router.get('/incidencias/:id', ruta(async (req, res) => {
    res.json(await conSesiones(await incidencias.obtener(req.params.id), req.usuario.usuario));
  }));

  // Seguimiento: título, descripción, tipo, estado, prioridad y fecha límite.
  // Solo cambia lo que venga en la petición.
  router.patch('/incidencias/:id', ruta(async (req, res) => {
    const b = req.body || {};
    const cambios = {};

    if (b.titulo !== undefined) {
      cambios.titulo = texto(b.titulo, 120);
      if (!cambios.titulo) throw new ErrorUsuario('El título no puede quedar vacío.', 400, 'titulo_no_puede_quedar_vacio');
    }
    if (b.descripcion !== undefined) {
      cambios.descripcion = texto(b.descripcion, 20000);
      if (!cambios.descripcion) throw new ErrorUsuario('La descripción no puede quedar vacía.', 400, 'descripcion_no_puede_quedar_vacia');
    }
    if (b.tipo !== undefined) {
      if (!TIPOS.includes(b.tipo)) throw new ErrorUsuario('Tipo no válido.', 400, 'tipo_no_valido');
      cambios.tipo = b.tipo;
    }
    if (b.estado !== undefined) {
      if (!elegibles(incidencias.ESTADOS).includes(b.estado)) throw new ErrorUsuario('Estado no válido.', 400, 'estado_no_valido');
      cambios.estado = b.estado;
    }
    if (b.prioridad !== undefined) {
      if (!elegibles(incidencias.PRIORIDADES).includes(b.prioridad)) throw new ErrorUsuario('Prioridad no válida.', 400, 'prioridad_no_valida');
      cambios.prioridad = b.prioridad;
    }
    if (b.limite !== undefined) {
      if (b.limite && !esDia(b.limite)) throw new ErrorUsuario('Fecha límite no válida.', 400, 'fecha_limite_no_valida');
      cambios.limite = b.limite || '';
    }
    // El artículo de Sindri con que se factura; vacío, el que se deduce del título.
    if (b.servicio !== undefined) {
      const sku = String(b.servicio || '').trim();
      if (sku && !/^[A-Za-z0-9._-]{1,40}$/.test(sku)) throw new ErrorUsuario('Servicio no válido.', 400, 'servicio_no_valido');
      cambios.servicio = sku;
    }

    // A qué cliente se cobra: uno que vea quien lo elige; vacío, el de quien trabaja.
    if (b.clienteId !== undefined) {
      const antes = (await incidencias.obtener(req.params.id)).clienteId;
      const [viejo] = antes ? await consulta('SELECT nombre FROM ha_cliente WHERE id = ?', [antes]) : [];
      const nuevo = b.clienteId ? await fact.clientePorId(b.clienteId, req.usuario.usuario) : null;
      cambios.clienteId = nuevo ? nuevo.id : null;
      cambios.clienteNombre = nuevo ? nuevo.nombre : '';
      cambios.clienteAntes = viejo ? viejo.nombre : '';
    }

    // No se resuelve ni se cierra con el cronómetro en marcha sobre ella.
    if (cambios.estado === 'resolved' || cambios.estado === 'closed') {
      const activo = await cronometroDe(req.usuario.id);
      if (activo && Number(activo.incidenciaId) === Number(req.params.id)) {
        throw new ErrorUsuario('Para el cronómetro antes de dar la incidencia por terminada.', 409, 'cronometro_antes_dar_incidencia_terminada');
      }
    }

    const incidencia = await incidencias.actualizar(req.params.id, cambios);
    // Sus sesiones sin cobrar se van con el cliente nuevo (y con su tarifa), también en Sindri.
    if (cambios.clienteId !== undefined) await fact.sesionesAlCliente(incidencia.id);
    res.json(await conSesiones(incidencia, req.usuario.usuario));
  }));

  // Con inicio y fin es una sesión apuntada a mano (la que se olvidó con el cronómetro, por
  // ejemplo): el tiempo sale de las dos horas.
  router.post('/incidencias/:id/notas', ruta(async (req, res) => {
    const nota = texto(req.body.texto, 20000);
    const tramo = req.body.inicio || req.body.fin ? fact.tramoValido(req.body.inicio, req.body.fin) : null;
    const minutos = tramo ? tramo.minutos : Math.max(0, Math.round(Number(req.body.minutos) || 0));
    if (!nota && !minutos) throw new ErrorUsuario('Escribe una nota o indica el tiempo.', 400, 'escribe_nota_indica_tiempo');

    res.status(201).json(await conSesiones(await registrarNota(req.params.id, nota, minutos, req.usuario.usuario, tramo), req.usuario.usuario));
  }));

  router.post('/incidencias/:id/adjuntos', ruta(async (req, res) => {
    const nombre = texto(req.body.nombre, 200).replace(/[\\/:*?"<>|]/g, '_');
    const contenido = String(req.body.contenido || '');
    if (!nombre || !contenido) throw new ErrorUsuario('Elige un fichero.', 400, 'elige_fichero');
    if (contenido.length * 0.75 > MAX_ADJUNTO) throw new ErrorUsuario('El fichero supera los 10 MB.', 400, 'fichero_supera_10_mb');

    if (!/^[A-Za-z0-9+/]+=*$/.test(contenido)) throw new ErrorUsuario('El fichero no ha llegado bien. Vuelve a intentarlo.', 400, 'fichero_no_ha_llegado_bien');

    res.status(201).json(await conSesiones(await incidencias.adjuntar(req.params.id, nombre, contenido, req.usuario.usuario), req.usuario.usuario));
  }));

  router.get('/incidencias/:id/adjuntos/:adjuntoId', ruta(async (req, res) => {
    const fichero = await incidencias.adjunto(req.params.id, req.params.adjuntoId);
    res.set({
      'Content-Type': 'application/octet-stream',
      'Content-Disposition': "attachment; filename*=UTF-8''" + encodeURIComponent(fichero.nombre)
    });
    res.send(fichero.contenido);
  }));
}

module.exports = { rutas };
