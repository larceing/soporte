// Un recorrido por todo Odin: cada llamada de su API, lo que envía a las otras apps y cómo quedan
// los datos. Se grabó con la versión anterior al framework (sha-8b91303) y la de ahora tiene que
// dar lo mismo: así se comprueba que no cambia ninguna conexión, dirección, clave ni id.
const { LLAVES, ...dobles } = require('./dobles');
const { baseNueva, arrancar, cliente, normalizador, volcado } = require('./motor');

const DIA = '2026-10-26';
const tramo = (a, b) => ({ inicio: `${DIA}T${a}:00.000Z`, fin: `${DIA}T${b}:00.000Z` });

async function recorrer(carpeta, base) {
  await baseNueva(base);
  const registro = [];
  const [sindri, tareas, mail, keycloak] = await Promise.all([dobles.sindri(registro), dobles.tareas(registro), dobles.mail(registro), dobles.keycloak(registro)]);
  const pasos = [];
  const correo = { MAIL_URL: mail.url, MAIL_LLAVE: LLAVES.mail, PORTAL_URL: 'https://soporte.example.test' };
  let odin = await arrancar(carpeta, base, correo);
  const direcciones = { sindri: sindri.url, tareas: tareas.url, mail: mail.url, keycloak: keycloak.url, odin: odin.url };

  // Hace una llamada y apunta qué respondió y qué salió hacia las otras apps mientras tanto.
  const con = (quien, nombre) => async (metodo, ruta, cuerpo, cabeceras) => {
    const desde = registro.length;
    const r = await quien(metodo, ruta, cuerpo, cabeceras);
    // Los avisos por correo salen sin esperar a la respuesta.
    if (/login|recuperar|restablecer|clave|sso/.test(ruta)) await new Promise(x => setTimeout(x, 120));
    pasos.push({ quien: nombre, peticion: metodo + ' ' + ruta, estado: r.estado, tipo: r.tipo, destino: r.destino, fichero: r.fichero, datos: /html|css|javascript|image/.test(r.tipo) ? '' : r.datos, salidas: registro.slice(desde) });
    return r.datos;
  };

  try {
    const crudaAna = cliente(odin.url);
    const ana = con(crudaAna, 'ana');
    const nadie = con(cliente(odin.url), 'nadie');

    // Sin sesión.
    await nadie('GET', '/version/');
    await nadie('GET', '/version');
    await nadie('GET', '/api/yo');
    await nadie('GET', '/api/incidencias');
    await nadie('POST', '/api/incidencias', { titulo: 'No' });
    await nadie('POST', '/api/login', { usuario: 'ana', clave: 'mala' });
    await nadie('POST', '/api/login', 'usuario=ana', { 'content-type': 'application/x-www-form-urlencoded' });
    await nadie('POST', '/api/login', '{roto', {});
    await nadie('POST', '/api/recuperar', { usuario: 'no-existe' });
    await nadie('POST', '/api/recuperar', { usuario: 'ana' });
    await nadie('POST', '/api/restablecer', { token: 'x', nueva: 'otra-clave-larga' });

    // Entrada y cuenta.
    await ana('POST', '/api/login', { usuario: 'ana', clave: 'clave-de-prueba-1' });
    await ana('GET', '/api/yo');
    await ana('GET', '/api/cuenta');
    await ana('PUT', '/api/cuenta/email', { email: 'mal' });
    await ana('PUT', '/api/cuenta/email', { email: 'ana@example.test' });
    await ana('POST', '/api/cuenta/correo-prueba', {});
    await ana('POST', '/api/cuenta/clave', { actual: 'no', nueva: 'clave-de-prueba-2' });
    await ana('POST', '/api/cuenta/clave', { actual: 'clave-de-prueba-1', nueva: 'corta' });
    await ana('POST', '/api/cuenta/clave', { actual: 'clave-de-prueba-1', nueva: 'clave-de-prueba-2' });
    await ana('GET', '/api/no-existe');

    // Ajustes y clientes.
    await ana('GET', '/api/catalogo');
    await ana('GET', '/api/config');
    await ana('PUT', '/api/config', { TARIFA_HORA: '20', IVA: '21', IRPF: '15', OTRA: 'no se guarda' });
    await ana('POST', '/api/trabajos/gasto', { concepto: 'Sin cliente', importe: 5 });
    await ana('POST', '/api/clientes', {});
    await ana('POST', '/api/clientes', { nombre: 'Talleres Prueba', razon_social: 'Talleres Prueba SL', nif: 'B1111111', email: 'taller@example.test', contacto: 'Eva', tarifa_hora: 45 });
    await ana('POST', '/api/clientes', { nombre: 'Hornos Ejemplo', nif: 'B2222222', direccion: 'Calle Falsa 1' });
    await ana('POST', '/api/clientes', { nombre: 'Hornos Ejemplo' });
    await ana('POST', '/api/clientes', { id: 2, nombre: 'Hornos Ejemplo', nif: 'B2222222', telefono: '600' });
    await ana('GET', '/api/clientes');
    await ana('GET', '/api/horas/tarifa');

    // Incidencias.
    await ana('POST', '/api/incidencias', {});
    await ana('POST', '/api/incidencias', { titulo: 'X', prioridad: 'immediate' });
    await ana('POST', '/api/incidencias', { titulo: 'X', limite: 'mañana' });
    await ana('POST', '/api/incidencias', { titulo: 'La impresora no imprime', descripcion: 'Bandeja 2 <b>atascada</b>', prioridad: 'urgent', limite: '2026-10-30', clienteId: 1 });
    await ana('POST', '/api/incidencias', { tipo: 'Petición', titulo: 'Informe de ventas en Power BI' });
    await ana('POST', '/api/incidencias', { titulo: 'Para cambiar', prioridad: 'low', clienteId: 99 });
    await ana('POST', '/api/incidencias', { titulo: 'Revisar la copia de seguridad', prioridad: 'low' });
    await ana('GET', '/api/incidencias');
    await ana('GET', '/api/incidencias/1');
    await ana('GET', '/api/incidencias/99');
    await ana('GET', '/api/incidencias/abc');
    await ana('PATCH', '/api/incidencias/3', { titulo: 'Revisar las copias', descripcion: 'Todas', tipo: 'Petición', prioridad: 'high', limite: '2026-11-02', servicio: 'COP-CONF', clienteId: 2 });
    await ana('PATCH', '/api/incidencias/3', { estado: 'feedback', limite: '', servicio: '', clienteId: null });
    for (const malo of [{ titulo: '' }, { descripcion: '' }, { tipo: 'Otro' }, { estado: 'confirmed' }, { prioridad: 'nada' }, { limite: '1' }, { servicio: 'con espacios' }, { clienteId: 77 }]) {
      await ana('PATCH', '/api/incidencias/3', malo);
    }
    await ana('PATCH', '/api/incidencias/3', {});

    // Notas, sesiones y ficheros.
    await ana('POST', '/api/incidencias/1/notas', {});
    await ana('POST', '/api/incidencias/1/notas', { texto: 'Revisado por teléfono' });
    await ana('POST', '/api/incidencias/1/notas', { texto: 'Cambio de rodillo', ...tramo('08:00', '09:30') });
    await ana('POST', '/api/incidencias/2/notas', { texto: 'Primera versión', ...tramo('10:00', '10:20') });
    await ana('POST', '/api/incidencias/3/notas', { texto: 'Prueba', ...tramo('11:00', '12:00') });
    await ana('POST', '/api/incidencias/1/notas', { texto: 'Al revés', ...tramo('12:00', '11:00') });
    await ana('POST', '/api/incidencias/1/notas', { texto: 'Muchos', minutos: 5000 });
    await ana('POST', '/api/incidencias/1/adjuntos', { nombre: 'foto/1.txt', contenido: Buffer.from('hola').toString('base64') });
    await ana('POST', '/api/incidencias/1/adjuntos', { nombre: 'x', contenido: '%%' });
    await ana('POST', '/api/incidencias/1/adjuntos', {});
    await ana('GET', '/api/incidencias/1/adjuntos/1');
    await ana('GET', '/api/incidencias/2/adjuntos/1');

    // Cronómetro.
    await ana('GET', '/api/cronometro');
    await ana('POST', '/api/cronometro/parar', {});
    await ana('POST', '/api/cronometro/iniciar', { incidenciaId: 2 });
    await ana('POST', '/api/cronometro/iniciar', { incidenciaId: 1 });
    await ana('PATCH', '/api/incidencias/2', { estado: 'resolved' });
    await ana('GET', '/api/cronometro');
    await ana('POST', '/api/cronometro/descartar', {});

    // Horas.
    await ana('POST', '/api/trabajos/gasto', { concepto: 'Licencia', importe: '9,5', dia: DIA, clienteId: 1 });
    await ana('POST', '/api/trabajos/gasto', { concepto: 'Mal', importe: 'x' });
    await ana('POST', '/api/trabajos/gasto', {});
    await ana('GET', '/api/trabajos');
    await ana('GET', '/api/trabajos?cobro=PENDIENTE&desde=2026-10-01&hasta=2026-10-31&q=rodillo');
    await ana('GET', '/api/trabajos?clienteId=1');
    await ana('PUT', '/api/trabajos/1', { ...tramo('08:00', '10:15'), texto: 'Cambio de rodillo y prueba' });
    await ana('PUT', '/api/trabajos/2', { ...tramo('10:00', '10:20'), horas: '1,5' });
    await ana('PUT', '/api/trabajos/2', { ...tramo('10:00', '10:20'), horas: 'x' });
    await ana('PUT', '/api/trabajos/4', tramo('10:00', '10:20'));
    await ana('PUT', '/api/trabajos/99', tramo('10:00', '10:20'));
    await ana('POST', '/api/trabajos/3/estado', { estado: 'NO_COBRAR' });
    await ana('POST', '/api/trabajos/3/estado', { estado: 'RARO' });
    await ana('GET', '/api/trabajos?cobro=NO_COBRAR');
    await ana('POST', '/api/trabajos/3/estado', { estado: 'CERRADA' });
    await ana('PATCH', '/api/incidencias/3', { clienteId: 2 });
    await ana('GET', '/api/resumen');
    await ana('GET', '/api/exportar-sindri');

    // Sindri: sin conexión, con llave mala, con la buena, y lo que cambia después.
    await ana('GET', '/api/sindri');
    await ana('GET', '/api/sindri/servicios');
    await ana('PUT', '/api/sindri', { url: 'ftp://no' });
    await ana('PUT', '/api/sindri', { url: sindri.url + '/', llave: 'mala' });
    await ana('POST', '/api/sindri/enviar', {});
    await ana('PUT', '/api/sindri', { url: sindri.url, llave: LLAVES.sindri });
    await ana('GET', '/api/config');
    await ana('POST', '/api/sindri/enviar', {});
    await ana('GET', '/api/sindri/servicios');
    Object.assign([...sindri.general.facturar.values()][0], { estado: 'en_pedido', pedido: 'PV-0001' });
    await ana('POST', '/api/sindri/enviar', {});
    await ana('GET', '/api/trabajos?cobro=SINDRI');
    await ana('PUT', '/api/trabajos/1', tramo('08:00', '09:00'));
    await ana('POST', '/api/trabajos/1/estado', { estado: 'NO_COBRAR' });
    await ana('POST', '/api/trabajos/3/estado', { estado: 'NO_COBRAR' });
    await ana('POST', '/api/sindri/enviar', {});

    // Cobros apuntados a mano.
    await ana('POST', '/api/cobros', {});
    await ana('POST', '/api/cobros', { ids: [2, 4], fecha: '2026-11-05' });
    await ana('POST', '/api/cobros', { ids: [2], fecha: '2026-11-05', concepto: 'Transferencia', nota: 'Fuera de Sindri' });
    await ana('POST', '/api/cobros', { ids: [2], fecha: '2026-11-05' });
    await ana('GET', '/api/trabajos?cobro=COBRADO');
    await ana('GET', '/api/resumen');
    await ana('POST', '/api/cobros/1/deshacer', {});
    await ana('POST', '/api/cobros/1/deshacer', {});
    await ana('POST', '/api/cobros', { ids: [4], fecha: '2026-11-06' });

    // Tareas.
    await ana('GET', '/api/tareas');
    await ana('PUT', '/api/tareas', { url: 'no' });
    await ana('PUT', '/api/tareas', { url: tareas.url + '/api/', llave: LLAVES.tareas });
    await ana('POST', '/api/tareas/enviar', {});
    await ana('PUT', '/api/tareas', { proyecto: 'soporte' });
    await ana('POST', '/api/tareas/enviar', {});
    await ana('POST', '/api/tareas/enviar', {});
    await ana('PATCH', '/api/incidencias/1', { titulo: 'La impresora sigue sin imprimir', limite: '' });
    await ana('PATCH', '/api/incidencias/2', { estado: 'closed' });
    await ana('POST', '/api/tareas/enviar', {});
    await ana('POST', '/api/incidencias/2/notas', { texto: 'Con tiempo', minutos: 10 });
    await ana('PATCH', '/api/incidencias/2', { estado: 'assigned' });
    tareas.lista.delete('703');
    await ana('PATCH', '/api/incidencias/3', { prioridad: 'low' });
    await ana('POST', '/api/tareas/enviar', {});
    await ana('POST', '/api/tareas/enviar', {});

    // Correo.
    await ana('POST', '/api/correo/vista', { asunto: 'Hola', mensaje: 'Texto', botonUrl: 'https://example.test' });
    await ana('POST', '/api/correo/enviar', { para: 'mal', asunto: 'a', mensaje: 'b' });
    await ana('POST', '/api/correo/enviar', { para: 'uno@example.test', asunto: 'a', mensaje: 'b', botonUrl: 'javascript:1' });
    await ana('POST', '/api/correo/enviar', { para: 'falla@example.test', asunto: 'a', mensaje: 'b' });
    await ana('POST', '/api/correo/enviar', { para: 'uno@example.test; dos@example.test', asunto: 'Listo', mensaje: 'Ya imprime', botonUrl: 'https://example.test', botonTexto: 'Ver', incidenciaId: 1 });
    await ana('GET', '/api/correo/enviados');
    await ana('POST', '/api/cuenta/resumen', {});

    // Llaves de agente y MCP.
    await ana('POST', '/api/llaves-agente', { nombre: 'Con Espacios', nivel: 'cambiar' });
    await ana('POST', '/api/llaves-agente', { nombre: 'lector', nivel: 'todo' });
    const lee = await ana('POST', '/api/llaves-agente', { nombre: 'lector', nivel: 'consultar' });
    const cambia = await ana('POST', '/api/llaves-agente', { nombre: 'agente', nivel: 'cambiar', dias: 30 });
    const lector = con(cliente(odin.url, { authorization: 'Bearer ' + lee.llave }), 'lector');
    const agente = con(cliente(odin.url, { authorization: 'Bearer ' + cambia.llave }), 'agente');
    await lector('GET', '/api/agente/yo');
    await lector('GET', '/api/agente/rutas');
    await lector('GET', '/api/agente/traspaso');
    await lector('GET', '/api/incidencias/1');
    await lector('POST', '/api/incidencias/1/notas', { texto: 'no' });
    await agente('POST', '/api/incidencias/1/notas', { texto: 'Desde el agente' });
    await agente('GET', '/api/cuenta');
    await agente('PUT', '/api/sindri', { llave: 'x' });
    await agente('PUT', '/api/tareas', { llave: 'x' });
    await agente('GET', '/api/llaves-agente');
    await ana('GET', '/api/agente/yo');
    const rpc = (method, params) => ({ jsonrpc: '2.0', id: 1, method, params });
    for (const [m, p] of [['initialize', {}], ['ping', {}], ['tools/list', {}], ['nada', {}],
      ['tools/call', { name: 'odin_yo', arguments: {} }],
      ['tools/call', { name: 'odin_consultar', arguments: { ruta: '/cronometro' } }],
      ['tools/call', { name: 'odin_consultar', arguments: { ruta: '/cuenta' } }],
      ['tools/call', { name: 'odin_cambiar', arguments: { metodo: 'POST', ruta: '/incidencias/3/notas', cuerpo: { texto: 'Por MCP' } } }]]) {
      await agente('POST', '/api/agente/mcp', rpc(m, p));
    }
    await lector('POST', '/api/agente/mcp', rpc('tools/list', {}));
    await agente('POST', '/api/agente/mcp', { jsonrpc: '2.0', method: 'notifications/initialized' });
    await agente('GET', '/api/agente/mcp');
    await ana('POST', '/api/llaves-agente/' + lee.id + '/revocar', {});
    await ana('POST', '/api/llaves-agente/' + lee.id + '/revocar', {});
    await lector('GET', '/api/yo');
    await ana('GET', '/api/llaves-agente');

    // Empresa propia, tarifa y lo que se comparte.
    await ana('GET', '/api/compartir');
    await ana('PUT', '/api/compartir', { usuario: 'raso', que: 'horas', ver: true });
    await ana('PUT', '/api/compartir', { usuario: 'ana', que: 'horas', ver: true });
    await ana('PUT', '/api/compartir', { usuario: 'it', que: 'nada', ver: true });
    await ana('PUT', '/api/compartir', { usuario: 'raso', que: 'horas', ver: false });
    await ana('PUT', '/api/horas/tarifa', { tarifa: '-1' });
    await ana('PUT', '/api/horas/tarifa', { tarifa: '33,5' });
    await ana('PUT', '/api/sindri/mia', {});
    await ana('PUT', '/api/sindri/mia', { llave: 'mala' });
    await ana('PUT', '/api/sindri/mia', { llave: LLAVES.sindri });

    // Bajo una ruta: redirecciones y dirección propia con su prefijo.
    const bajo = con(cliente(odin.url, { 'x-forwarded-prefix': '/soporte', 'x-forwarded-proto': 'https' }), 'bajo ruta');
    await bajo('GET', '/login/');
    await bajo('GET', '/api/yo');
    await bajo('GET', '/version/');

    await ana('POST', '/api/logout', {});
    await ana('GET', '/api/yo');
    await odin.parar();

    // Con Keycloak y con las conexiones puestas en el entorno, como en el servidor.
    odin = await arrancar(carpeta, base, {
      ...correo, AUTH_MODO: 'sso', KEYCLOAK_ISSUER: keycloak.url, KEYCLOAK_CLIENT_ID: 'soporte', KEYCLOAK_CLIENT_SECRET: 'secreto-prueba',
      KEYCLOAK_GRUPO_APP: 'PRO/Soporte', KEYCLOAK_GRUPO_ADMIN_GLOBAL: 'IT', PORTAL_ADMIN_SSO: 'admin',
      SINDRI_URL: sindri.url, SINDRI_LLAVE: LLAVES.sindri, TAREAS_URL: tareas.url, TAREAS_LLAVE: LLAVES.tareas, TAREAS_PROYECTO: 'Soporte'
    });
    direcciones.odin2 = odin.url;
    const entrar = async (code) => {
      const c = cliente(odin.url, { 'x-forwarded-prefix': '/soporte' });
      const ida = await c('GET', '/login');
      const u = new URL(ida.destino);
      pasos.push({ quien: code, peticion: 'ida a Keycloak', camino: u.origin + u.pathname, cliente: u.searchParams.get('client_id'), vuelta: u.searchParams.get('redirect_uri'), tipo: u.searchParams.get('response_type') });
      const r = con(c, code);
      await r('GET', '/sso?code=' + code + '&state=' + u.searchParams.get('state'));
      return r;
    };
    await con(cliente(odin.url), 'nadie')('GET', '/sso?code=admin&state=falso');
    await con(cliente(odin.url), 'nadie')('POST', '/api/login', { usuario: 'ana', clave: 'x' });
    await entrar('malo');
    await entrar('fuera');
    await entrar('raso');
    const admin = await entrar('admin');
    await admin('GET', '/api/yo');
    await admin('GET', '/api/cuenta');
    await admin('GET', '/api/incidencias');
    await admin('GET', '/api/sindri');
    await admin('GET', '/api/tareas');
    await admin('POST', '/api/sindri/enviar', {});
    await admin('POST', '/api/tareas/enviar', {});
    const it = await entrar('it');
    await it('PUT', '/api/sindri/mia', { llave: LLAVES.persona });
    await it('PUT', '/api/config', { TARIFA_HORA: '99' });
    await it('GET', '/api/incidencias');
    await it('GET', '/api/incidencias/1');
    await it('POST', '/api/clientes', { nombre: 'Cliente de IT', nif: 'B3333333' });
    await it('POST', '/api/incidencias', { titulo: 'Servidor Linux lento' });
    await it('POST', '/api/incidencias/4/notas', { texto: 'Mirado', ...tramo('07:00', '07:30') });
    await it('POST', '/api/sindri/enviar', {});
    await it('GET', '/api/trabajos');
    await it('PUT', '/api/compartir', { usuario: 'admin', que: 'incidencias', ver: true });
    await admin('GET', '/api/incidencias/4');
    await admin('GET', '/api/compartir');
    await it('PUT', '/api/sindri/mia', { quitar: true });
    await it('GET', '/api/sindri');
    await admin('POST', '/api/sindri/enviar', {});
    await admin('POST', '/api/logout', {});
    await odin.parar();

    const normal = normalizador(direcciones);
    return { pasos: normal(pasos), datos: normal(await volcado(base)) };
  } finally {
    await odin.parar();
    for (const d of [sindri, tareas, mail, keycloak]) { d.srv.closeAllConnections(); d.srv.close(); }
  }
}

module.exports = { recorrer };
