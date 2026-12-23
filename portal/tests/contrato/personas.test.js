// Quién ve qué: quien trabaja con su propia empresa no se lleva los clientes, el emisor ni los
// envíos de quien lleva el gestor. Necesita una MariaDB vacía, como contrato.test.js.
const assert = require('assert');
const path = require('path');
const dobles = require('./dobles');
const { baseNueva, arrancar, cliente, enBase } = require('./motor');

const BASE = 'odin_prueba_personas';
const CLAVE = 'clave-de-prueba-1';

(async () => {
  await baseNueva(BASE);
  const tareas = await dobles.tareas([]);
  const odin = await arrancar(path.join(__dirname, '../..'), BASE);
  try {
    // Eva entra con la misma clave que Ana y tiene su propia empresa de Sindri.
    await enBase(BASE, `INSERT INTO ha_usuario (usuario, clave_hash, rol, email, creado_en)
      SELECT 'eva', clave_hash, rol, '', UTC_TIMESTAMP() FROM ha_usuario WHERE usuario = 'ana'`);
    await enBase(BASE, "INSERT INTO ha_config (clave, valor) VALUES ('EMISOR_NOMBRE', 'Empresa de Ana'), ('EMISOR_NIF', '12345678Z')");
    const [ana, eva] = [cliente(odin.url), cliente(odin.url)];
    await ana('POST', '/api/login', { usuario: 'ana', clave: CLAVE });
    await eva('POST', '/api/login', { usuario: 'eva', clave: CLAVE });
    // Mientras no trabaja aparte ve lo de Ana. Ana la separa y deja de verlo; se puede deshacer
    // hasta que tenga algo suyo, y quien trabaja aparte no puede separar a nadie.
    await ana('POST', '/api/clientes', { nombre: 'Antes de separar', nif: 'B4444444' });
    const ve = async () => (await eva('GET', '/api/clientes')).datos.some(c => c.nombre === 'Antes de separar');
    const aparte = (quien, usuario, si) => quien('PUT', '/api/sindri/aparte', { usuario, aparte: si });
    assert.strictEqual(await ve(), true);
    assert.deepStrictEqual((await aparte(ana, 'Eva ', true)).datos.aparte, ['eva']);
    assert.strictEqual(await ve(), false);
    assert.strictEqual((await aparte(ana, 'eva', false)).estado, 200);
    assert.strictEqual(await ve(), true);
    assert.strictEqual((await aparte(ana, 'eva', false)).estado, 404);
    assert.strictEqual((await aparte(ana, 'ana', true)).estado, 400);
    assert.strictEqual((await aparte(ana, 'eva', true)).estado, 200);
    assert.strictEqual((await aparte(eva, 'ana', true)).estado, 403);
    assert.strictEqual((await aparte(eva, 'eva', false)).estado, 403);
    assert.deepStrictEqual((await eva('GET', '/api/sindri/aparte')).datos, { puede: false, personas: [], aparte: [] });
    await ana('POST', '/api/clientes', { nombre: 'Cliente de Ana', nif: 'B1111111', notas: 'Privado' });
    await ana('POST', '/api/clientes', { nombre: 'Compartido', nif: 'B2222222' });
    await eva('POST', '/api/clientes', { nombre: 'Cliente de Eva', nif: 'B3333333' });

    const nombres = async quien => (await quien('GET', '/api/exportar-sindri')).datos.clientes.map(c => c.name).filter(n => /Cliente de|Compartido/.test(n)).sort();
    assert.deepStrictEqual(await nombres(eva), ['Cliente de Eva']);
    assert.deepStrictEqual(await nombres(ana), ['Cliente de Ana', 'Compartido']);

    assert.strictEqual((await aparte(ana, 'eva', false)).estado, 409);

    // Si trabaja para un cliente compartido, ese sí va con lo que tiene por facturar.
    const [{ id }] = await enBase(BASE, "SELECT id FROM ha_cliente WHERE nombre = 'Compartido'");
    await ana('PUT', '/api/compartir', { usuario: 'eva', que: 'clientes', ver: true });
    assert.strictEqual((await eva('POST', '/api/trabajos/gasto', { clienteId: id, concepto: 'Cable', importe: '5' })).estado, 201);
    assert.deepStrictEqual(await nombres(eva), ['Cliente de Eva', 'Compartido']);

    // El emisor es la empresa de Ana.
    assert.strictEqual((await ana('GET', '/api/exportar-sindri')).datos.empresa.name, 'Empresa de Ana');
    assert.strictEqual((await eva('GET', '/api/exportar-sindri')).datos.empresa, undefined);
    assert.strictEqual((await ana('GET', '/api/config')).datos.EMISOR_NIF, '12345678Z');
    const cfg = (await eva('GET', '/api/config')).datos;
    assert.deepStrictEqual(Object.keys(cfg).sort(), ['HORAS_MINIMAS', 'IRPF', 'IVA', 'MONEDA', 'TARIFA_HORA']);

    // El último envío a Tareas es del grupo general.
    await ana('PUT', '/api/tareas', { url: tareas.url, llave: dobles.LLAVES.tareas, proyecto: 'soporte' });
    assert.ok((await ana('POST', '/api/tareas/enviar', {})).datos.ultima);
    assert.strictEqual((await eva('GET', '/api/tareas')).datos.ultima, null);
    assert.strictEqual((await eva('POST', '/api/tareas/enviar', {})).datos.ultima, null);
    console.log('personas: bien');
  } finally {
    await odin.parar();
    tareas.srv.closeAllConnections();
    tareas.srv.close();
  }
})().catch(e => { console.error(e); process.exit(1); });
