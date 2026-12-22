// Un trabajo de fondo a la vez, aunque haya dos copias de Odin en marcha (al cambiar de versión).
const { pool } = require('./db');

// Devuelve lo que devuelva la función, o null si otra copia la está haciendo.
async function conBloqueo(nombre, hacer, espera = 0) {
  const con = await pool.getConnection();
  const clave = (process.env.DB_NAME + ':' + nombre).slice(-64);
  let mio = false;
  try {
    const [[fila]] = /** @type {any} */ (await con.query('SELECT GET_LOCK(?, ?) AS mio', [clave, espera]));
    mio = fila.mio === 1;
    return mio ? await hacer() : null;
  } finally {
    if (mio) await con.query('SELECT RELEASE_LOCK(?)', [clave]).catch(() => {});
    con.release();
  }
}

module.exports = { conBloqueo };
