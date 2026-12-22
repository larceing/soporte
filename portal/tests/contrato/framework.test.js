// Lo que añade el framework: salud, sesión, /api/v1, errores, permisos revisados y que cambiar una
// dirección no pierda la llave. Necesita una MariaDB vacía, como contrato.test.js.
const assert = require('assert');
const path = require('path');
const dobles = require('./dobles');
const { baseNueva, arrancar, cliente, enBase } = require('./motor');

const BASE = 'odin_prueba_framework';
const PORTAL = path.join(__dirname, '../..');

(async () => {
  await baseNueva(BASE);
  const [tareas, keycloak] = await Promise.all([dobles.tareas([]), dobles.keycloak([])]);
  let odin = await arrancar(PORTAL, BASE);
  try {
    const nadie = cliente(odin.url);
    const salud = await nadie('GET', '/api/health');
    assert.strictEqual(salud.estado, 200);
    assert.deepStrictEqual(salud.datos, {
      ok: true, version: 'sha-prueba', entorno: 'local', auth: 'local', base_de_datos: 'bien', esquema: 2,
      sistemas: { sindri: 'sin_configurar', tareas: 'sin_configurar', correo: 'sin_configurar' }
    });
    const bajo = cliente(odin.url, { 'x-forwarded-prefix': '/soporte' });
    assert.deepStrictEqual((await bajo('GET', '/api/sesion')).datos.portada, '/');
    assert.deepStrictEqual((await nadie('GET', '/api/sesion')).datos.portada, '');
    assert.strictEqual((await nadie('GET', '/api/sesion')).datos.usuario, null);
    assert.strictEqual((await nadie('GET', '/')).estado, 200);

    const ana = cliente(odin.url);
    const entrada = await ana('POST', '/api/login', { usuario: 'ana', clave: 'clave-de-prueba-1' });
    assert.match(entrada.cookies[0], /Max-Age=43200;.*HttpOnly; SameSite=Lax/);
    assert.deepStrictEqual((await ana('GET', '/api/sesion')).datos.usuario, { usuario: 'ana', rol: 'admin' });
    const api = (await ana('GET', '/api/v1/openapi.json')).datos;
    assert.ok(api.paths['/incidencias/{id}'].patch && Object.keys(api.paths).length > 30);
    assert.deepStrictEqual((await ana('GET', '/api/v1/yo')).datos, (await ana('GET', '/api/yo')).datos);

    const e = await ana('POST', '/api/incidencias', { titulo: '' });
    assert.strictEqual(e.estado, 400);
    assert.deepStrictEqual(Object.keys(e.datos), ['ok', 'error', 'clave', 'peticion']);
    assert.strictEqual((await ana('POST', '/api/incidencias', { titulo: 'X' }, { 'sec-fetch-site': 'cross-site' })).estado, 403);

    // Cambiar solo la dirección no cambia nada: la llave y la conexión siguen.
    await ana('PUT', '/api/tareas', { url: tareas.url, llave: dobles.LLAVES.tareas, proyecto: 'soporte' });
    const cambio = await ana('PUT', '/api/tareas', { url: 'http://otra.example.test' });
    assert.strictEqual(cambio.estado, 409);
    assert.strictEqual(cambio.datos.clave, 'direccion_sin_llave');
    const despues = (await ana('GET', '/api/tareas')).datos;
    assert.deepStrictEqual([despues.configurado, despues.url], [true, tareas.url]);
    assert.strictEqual((await ana('POST', '/api/tareas/enviar', {})).datos.ultima.ok, true);

    await new Promise(r => setTimeout(r, 200));
    const hechos = await enBase(BASE, 'SELECT usuario, via, accion, estado FROM ha_auditoria ORDER BY id');
    assert.ok(hechos.some(h => h.usuario === 'ana' && h.via === 'web' && h.accion === 'PUT /tareas' && h.estado === 409));

    // Una sesión de antes, de 30 días, también caduca a las 12 horas.
    await enBase(BASE, 'UPDATE ha_sesion SET creado_en = UTC_TIMESTAMP() - INTERVAL 13 HOUR');
    assert.strictEqual((await ana('GET', '/api/yo')).estado, 401);
    await odin.parar();
    assert.ok(!odin.salida.join('').includes(dobles.LLAVES.tareas));

    // Keycloak: permisos revisados cada 15 minutos.
    odin = await arrancar(PORTAL, BASE, {
      AUTH_MODO: 'sso', KEYCLOAK_ISSUER: keycloak.url, KEYCLOAK_CLIENT_ID: 'soporte', KEYCLOAK_CLIENT_SECRET: 'x',
      KEYCLOAK_GRUPO_APP: 'PRO/Soporte', KEYCLOAK_GRUPO_ADMIN_GLOBAL: 'IT', APP_URL_PUBLICA: 'https://pro.example.test/soporte/'
    });
    assert.strictEqual((await cliente(odin.url)('GET', '/api/health')).datos.entorno, 'pro');
    const entrar = async () => {
      const c = cliente(odin.url);
      const estado = new URL((await c('GET', '/login')).destino).searchParams.get('state');
      await c('GET', '/sso?code=admin&state=' + estado);
      return c;
    };
    const toca = () => enBase(BASE, 'UPDATE ha_sesion SET revisada_en = UTC_TIMESTAMP() - INTERVAL 16 MINUTE');
    let admin = await entrar();
    const [guardado] = await enBase(BASE, 'SELECT refresco FROM ha_sesion WHERE refresco IS NOT NULL');
    assert.ok(!guardado.refresco.includes('refresco'));
    for (const [estado, espera] of [['bien', 200], ['caido', 200], ['sin grupo', 401]]) {
      dobles.ESTADO.refresco = estado;
      await toca();
      assert.strictEqual((await admin('GET', '/api/yo')).estado, espera, estado);
    }
    dobles.ESTADO.refresco = 'bien';
    admin = await entrar();
    dobles.ESTADO.refresco = 'no';
    await toca();
    assert.strictEqual((await admin('GET', '/api/yo')).estado, 401);
    console.log('framework: bien');
  } finally {
    await odin.parar();
    for (const d of [tareas, keycloak]) { d.srv.closeAllConnections(); d.srv.close(); }
  }
})().catch(e => { console.error(e); process.exit(1); });
