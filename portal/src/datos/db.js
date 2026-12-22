const mysql = require('mysql2/promise');

// El portal guarda todo en tablas con prefijo ha_, en la base de datos que
// antes compartía con MantisBT. Las tablas mantis_* no se tocan nunca desde
// aquí: solo se leen por la API de MantisBT para copiarlas (modulos/mantis).
const pool = mysql.createPool({
  host: process.env.DB_HOST || 'db',
  port: Number(process.env.DB_PORT) || 3306,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
  waitForConnections: true,
  connectionLimit: 5,
  timezone: 'Z',
  // Las fechas sin hora (periodos, día de un trabajo) viajan como 'AAAA-MM-DD'.
  dateStrings: ['DATE'],
  decimalNumbers: true
});

/** Devuelve las filas o, al escribir, el resultado de MySQL.
 * @param {string} sql @param {any} [params] @returns {Promise<any>} */
async function consulta(sql, params) {
  const [filas] = await pool.query(sql, params);
  return filas;
}

module.exports = { consulta, pool };
