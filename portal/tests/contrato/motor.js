// Arranca una versión de Odin contra una base de datos vacía y los dobles, y normaliza lo que
// cambia en cada pasada (fechas de hoy, puertos y llaves al azar).
const { spawn } = require('child_process');
const path = require('path');
const net = require('net');
const mysql = require('mysql2/promise');

const BD = {
  host: process.env.CONTRATO_DB_HOST || '127.0.0.1',
  port: Number(process.env.CONTRATO_DB_PORT) || 3306,
  user: process.env.CONTRATO_DB_USER || 'root',
  password: process.env.CONTRATO_DB_PASSWORD || ''
};

const puertoLibre = () => new Promise(r => { const s = net.createServer().listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => r(p)); }); });

async function baseNueva(nombre) {
  if (!/^odin_prueba_[a-z0-9_]+$/.test(nombre)) throw new Error('Nombre de base de pruebas no válido.');
  const con = await mysql.createConnection(BD);
  await con.query('DROP DATABASE IF EXISTS ' + nombre);
  await con.query('CREATE DATABASE ' + nombre + ' CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci');
  await con.end();
}

async function arrancar(carpeta, base, entorno = {}) {
  const puerto = await puertoLibre();
  const limpio = Object.fromEntries(Object.entries(process.env).filter(([k]) => /^(PATH|HOME|LANG)$/.test(k)));
  const salida = [];
  const hijo = spawn(process.execPath, ['server.js'], {
    cwd: path.resolve(carpeta),
    env: {
      ...limpio, NODE_ENV: 'production', TZ: 'Europe/Madrid', PORT: String(puerto), PROYECTO: 'PRUEBA', APP_VERSION: 'sha-prueba',
      DB_HOST: BD.host, DB_PORT: String(BD.port), DB_USER: BD.user, DB_PASSWORD: BD.password, DB_NAME: base,
      PORTAL_ADMIN_USER: 'ana', PORTAL_ADMIN_PASSWORD: 'clave-de-prueba-1', PORTAL_ADMIN_EMAIL: 'ana@example.test', ...entorno
    }
  });
  hijo.stdout.on('data', d => salida.push(String(d)));
  hijo.stderr.on('data', d => salida.push(String(d)));
  const url = 'http://127.0.0.1:' + puerto;
  for (let i = 0; ; i++) {
    const r = await fetch(url + '/version/').catch(() => null);
    if (r && r.ok) break;
    if (hijo.exitCode !== null || i > 200) throw new Error('Odin no arranca:\n' + salida.join(''));
    await new Promise(r2 => setTimeout(r2, 100));
  }
  const fin = new Promise(r => hijo.once('exit', r));
  const parar = () => { hijo.kill(); return fin; };
  return { url, puerto, salida, parar };
}

// Cliente con su cookie, como un navegador.
function cliente(url, inicial = {}) {
  let galleta = '';
  return async (metodo, ruta, cuerpo, cabeceras = {}) => {
    const r = await fetch(url + ruta, {
      method: metodo, redirect: 'manual',
      headers: { ...(galleta ? { cookie: galleta } : {}), ...(cuerpo !== undefined ? { 'content-type': 'application/json' } : {}), ...inicial, ...cabeceras },
      body: cuerpo !== undefined ? (typeof cuerpo === 'string' ? cuerpo : JSON.stringify(cuerpo)) : undefined
    });
    const puestas = r.headers.getSetCookie();
    for (const c of puestas) {
      const [par] = c.split(';');
      const nombre = par.split('=')[0];
      const resto = galleta.split('; ').filter(x => x && !x.startsWith(nombre + '='));
      galleta = [...resto, ...(par.endsWith('=') ? [] : [par])].join('; ');
    }
    const texto = await r.text();
    let datos = texto;
    try { datos = JSON.parse(texto); } catch (e) { /* no es JSON */ }
    return { estado: r.status, tipo: r.headers.get('content-type') || '', destino: r.headers.get('location') || '', fichero: r.headers.get('content-disposition') || '', cookies: puestas, datos };
  };
}

function normalizador(direcciones) {
  const ahora = Date.now();
  const cerca = t => Math.abs(t - ahora) < 36 * 3600 * 1000;
  const dia = d => new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Madrid' }).format(d);
  const deTexto = s => {
    let t = s;
    for (const [nombre, url] of Object.entries(direcciones)) t = t.split(url).join('<' + nombre + '>').split(encodeURIComponent(url)).join('<' + nombre + '>');
    return t
      // Según la máquina, la misma dirección llega como IPv4 o IPv6.
      .replace(/::ffff:127\.0\.0\.1/g, '127.0.0.1')
      .replace(/\p{L}+, \d{1,2} de \p{L}+ de \d{4}, \d{1,2}:\d{2}/gu, '<ahora largo>')
      .replace(/oda_[A-Za-z0-9_-]{43}/g, '<llave>')
      .replace(/\b[a-f0-9]{64}\b/g, '<azar>').replace(/\b[a-f0-9]{48}\b/g, '<azar>')
      .replace(/\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?Z/g, x => (cerca(Date.parse(x)) ? '<ahora>' : x))
      .replace(/\b(\d{8})-(\d{6})(-\d+)?\b/g, (x, d) => (cerca(Date.parse(d.replace(/(\d{4})(\d\d)(\d\d)/, '$1-$2-$3T12:00:00Z'))) ? '<sello>' : x))
      .split(dia(ahora).replace(/-/g, '')).join('<hoy8>')
      .split(dia(ahora).split('-').reverse().join('/')).join('<hoy/>')
      .split(dia(ahora)).join('<hoy>')
      .split(new Date(ahora).toISOString().slice(0, 10)).join('<hoy>');
  };
  const pasar = v => {
    if (typeof v === 'string') return deTexto(v);
    if (v instanceof Date) return deTexto(v.toISOString());
    if (Buffer.isBuffer(v)) return 'bytes:' + v.toString('base64');
    if (Array.isArray(v)) return v.map(pasar);
    if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, (k === 'final' || k === 'caduca') && x ? '<' + k + '>' : pasar(x)]));
    return v;
  };
  return pasar;
}

// Los datos de Odin tal como quedan en la base. Los secretos y lo que es al azar no se comparan.
const FUERA = new Set(['clave_hash', 'token_hash', 'final', 'caduca_en', 'usada_en']);
async function volcado(base) {
  const con = await mysql.createConnection({ ...BD, database: base, timezone: 'Z', dateStrings: ['DATE'], decimalNumbers: true });
  const [tablas] = await con.query("SELECT table_name AS t FROM information_schema.tables WHERE table_schema = ? AND table_name LIKE 'ha\\_%' ORDER BY table_name", [base]);
  const out = {};
  for (const { t } of tablas) {
    const [filas] = await con.query('SELECT * FROM `' + t + '` ORDER BY 1, 2');
    out[t] = filas.map(f => Object.fromEntries(Object.entries(f).filter(([k]) => !FUERA.has(k))));
  }
  await con.end();
  return out;
}

async function enBase(base, sql, params) {
  const con = await mysql.createConnection({ ...BD, database: base });
  try { return (await con.query(sql, params))[0]; } finally { await con.end(); }
}

module.exports = { BD, enBase, baseNueva, arrancar, cliente, normalizador, volcado };
