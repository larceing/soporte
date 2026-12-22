// Lo que comparten las rutas de incidencias, cronómetro, correo y horas.
const { consulta } = require('../../datos/db');
const { ErrorUsuario } = require('../../plataforma/errores');
const fact = require('../horas');
const incidencias = require('./incidencias');

async function cronometroDe(usuarioId) {
  const filas = await consulta(
    'SELECT incidencia_id AS incidenciaId, titulo, inicio FROM ha_cronometro WHERE usuario_id = ?',
    [usuarioId]
  );
  return filas[0] || null;
}

// La ficha lleva también sus sesiones de trabajo con su situación (pendiente, en un pedido de Sindri...).
// Las sesiones de la incidencia que ve quien pregunta: las suyas y las de quien le deje verlas.
async function conSesiones(incidencia, usuario) {
  return { ...incidencia, sesiones: await fact.trabajos({ incidenciaId: incidencia.id }, usuario || '') };
}

// Lo que es de todos (la conexión general con Sindri, la configuración): no lo cambia quien
// trabaja para su propia empresa.
async function soloGeneral(req) {
  if ((await fact.vista(req.usuario.usuario)).independiente) {
    throw new ErrorUsuario('Esto lo cambia quien lleva el gestor: tú trabajas con tu propia empresa.', 403, 'esto_cambia_quien_lleva_gestor');
  }
}

// Guarda una nota en la incidencia y, si lleva tiempo, la sesión facturable. El
// tiempo solo se registra en incidencias abiertas: si ya está resuelta hay que
// reabrirla, y así el seguimiento refleja que se volvió a trabajar en ella.
// tramo: { inicio, fin } (Date) si se sabe cuándo fue la sesión; si no, acabó ahora.
async function registrarNota(incidenciaId, nota, minutos, autor, tramo) {
  if (minutos > 0) {
    const previa = await incidencias.obtener(incidenciaId);
    if (!previa.abierta) {
      throw new ErrorUsuario('La incidencia está ' + previa.estadoTexto.toLowerCase() +
        '. Reábrela para registrar más tiempo.', 409, 'incidencia_reabrela_registrar_mas_tiempo');
    }
    if (minutos > fact.MAX_SESION_MIN) throw new ErrorUsuario('Una sesión no puede superar las 24 horas.', 400, 'sesion_no_puede_superar_24');
  }

  const fin = tramo ? tramo.fin : null;
  const { notaId, incidencia } = await incidencias.anadirNota(incidenciaId, { texto: nota, minutos: minutos, autor: autor, fecha: fin });

  if (minutos > 0) {
    await fact.trabajoDeTiempo({
      incidenciaId: incidencia.id,
      notaId: notaId,
      concepto: incidencia.titulo,
      detalle: nota,
      minutos: minutos,
      inicio: tramo ? tramo.inicio : null,
      fin: fin,
      autor: autor
    });
  }
  return incidencia;
}

// Antes de tocar o enseñar una incidencia: que sea suya o se la hayan compartido.
async function accesoIncidencia(req, id) {
  const [fila] = await consulta('SELECT dueno FROM ha_incidencia WHERE id = ?', [Number(id) || 0]);
  if (fila && !(await fact.vista(req.usuario.usuario)).veDe('incidencias', fila.dueno)) {
    throw new ErrorUsuario('Incidencia no encontrada.', 404, 'incidencia_no_encontrada');
  }
}

module.exports = { cronometroDe, conSesiones, soloGeneral, registrarNota, accesoIncidencia };
