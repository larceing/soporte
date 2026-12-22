// Dobles de las apps con las que habla Odin: Sindri, el gestor de tareas, Mail y Keycloak. Responden
// como las de verdad y apuntan todo lo que reciben, para comparar una versión de Odin con otra.
const http = require('http');

const LLAVES = { sindri: 'llave-sindri-general', persona: 'llave-sindri-persona', tareas: 'llave-tareas', mail: 'llave-mail' };

function levantar(nombre, registro, atender) {
  const srv = http.createServer((req, res) => {
    let crudo = '';
    req.on('data', c => { crudo += c; });
    req.on('end', () => {
      let cuerpo = crudo;
      try { cuerpo = crudo ? JSON.parse(crudo) : null; } catch (e) { /* formulario */ }
      registro.push({
        a: nombre, metodo: req.method, url: req.url, cuerpo,
        cabeceras: { autorizacion: req.headers.authorization || '', apiKey: req.headers['x-api-key'] || '', tipo: req.headers['content-type'] || '' }
      });
      const responder = (estado, datos) => {
        res.writeHead(estado, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify(datos));
      };
      atender(req, cuerpo, responder);
    });
  });
  return new Promise(r => srv.listen(0, '127.0.0.1', () => r({ srv, url: 'http://127.0.0.1:' + srv.address().port })));
}

function sindri(registro) {
  const empresas = {};
  for (const [llave, code] of [[LLAVES.sindri, '001'], [LLAVES.persona, '002']]) {
    empresas['Bearer ' + llave] = {
      yo: { app: 'incidencias', empresa: { id: 'emp-' + code, code, name: 'Empresa ' + code } },
      clientes: [{ id: 'cli-1', name: 'Talleres Prueba SL', trade_name: null, tax_id: 'B-1111111' }],
      productos: [{ sku: 'SOP-INC', name: 'Incidencias (Sindri)', kind: 'service', uom: 'h' }],
      facturar: new Map()
    };
  }
  const atender = (req, b, responder) => {
    const e = empresas[req.headers.authorization];
    if (!e) return responder(401, { error: 'Llave no válida' });
    const u = req.url.replace('/api/integracion/v1', '');
    if (u === '/yo') return responder(200, e.yo);
    if (u === '/clientes' && req.method === 'GET') return responder(200, e.clientes);
    if (u === '/productos' && req.method === 'GET') return responder(200, e.productos);
    if (u === '/por-facturar' && req.method === 'GET') return responder(200, [...e.facturar.values()].map(x => ({ ref: x.ref, estado: x.estado, pedido: x.pedido || null })));
    if (u === '/clientes') {
      if (b.tax_id === 'MAL') return responder(422, { error: 'NIF no válido: MAL' });
      e.clientes.push({ id: 'cli-' + (e.clientes.length + 1), ...b });
      return responder(201, { id: 'cli-' + e.clientes.length, creado: true });
    }
    if (u === '/productos') { e.productos.push({ ...b, kind: 'service' }); return responder(201, { id: b.sku, creado: true }); }
    if (u === '/por-facturar') {
      return responder(200, { elementos: b.elementos.map(x => {
        const antes = e.facturar.get(x.ref);
        if (antes && antes.estado !== 'pendiente') return { ref: x.ref, estado: 'en_pedido', pedido: antes.pedido };
        e.facturar.set(x.ref, { ...x, estado: 'pendiente' });
        return { ref: x.ref, estado: antes ? 'actualizado' : 'creado' };
      }) });
    }
    if (req.method === 'DELETE') { e.facturar.delete(decodeURIComponent(u.split('/').pop())); return responder(200, { ok: true }); }
    responder(404, {});
  };
  return levantar('sindri', registro, atender).then(x => ({ ...x, general: empresas['Bearer ' + LLAVES.sindri] }));
}

function tareas(registro) {
  const lista = new Map();
  let n = 700;
  return levantar('tareas', registro, (req, b, responder) => {
    if (req.headers['x-api-key'] !== LLAVES.tareas) return responder(401, { ok: false, error: 'clave no válida' });
    if (req.url === '/api/dimensiones/') return responder(200, { proyectos: [{ id: 'soporte', nombre: 'Soporte', columnas: ['Pendiente', 'En curso', 'Hecha'], hechas: ['Hecha'] }] });
    if (req.url === '/api/tareas/' && req.method === 'POST') { lista.set(String(++n), b); return responder(201, { ok: true, id: String(n) }); }
    const m = /^\/api\/tareas\/(\w+)\/(mover\/)?$/.exec(req.url);
    if (!m || !lista.has(m[1])) return responder(404, { ok: false, error: 'no existe' });
    Object.assign(lista.get(m[1]), b);
    responder(200, { ok: true });
  }).then(x => ({ ...x, lista }));
}

const mail = registro => levantar('mail', registro, (req, b, responder) => {
  if (req.headers.authorization !== 'Bearer ' + LLAVES.mail) return responder(401, { error: 'Llave no válida' });
  if (req.url === '/api/vista') return responder(200, { html: '<p>' + b.asunto + '</p>' });
  if (b.para.includes('falla@example.test')) return responder(502, { error: 'Buzón rechazado' });
  responder(200, { ok: true });
});

const ESTADO = { refresco: 'bien' };
const keycloak = registro => levantar('keycloak', registro, (req, b, responder) => {
  if (req.url === '/protocol/openid-connect/token') {
    const p = new URLSearchParams(String(b));
    // Para probar la revisión de permisos: ESTADO dice qué contesta Keycloak al refrescar.
    if (p.get('grant_type') === 'refresh_token') {
      if (ESTADO.refresco === 'caido') return responder(503, {});
      if (ESTADO.refresco === 'no') return responder(400, { error: 'invalid_grant' });
      const quien = ESTADO.refresco === 'sin grupo' ? 'fuera' : p.get('refresh_token').replace('refresco-', '');
      return responder(200, { access_token: 'token-' + quien, refresh_token: p.get('refresh_token') });
    }
    const code = p.get('code');
    return code === 'malo' ? responder(400, {}) : responder(200, { access_token: 'token-' + code, refresh_token: 'refresco-' + code, expires_in: 300 });
  }
  const quien = String(req.headers.authorization || '').replace('Bearer token-', '');
  const grupos = { admin: ['/PRO/Soporte/Admin'], it: ['/IT'], raso: ['/PRO/Soporte'], fuera: ['/PRO/Otra'] };
  if (!grupos[quien]) return responder(401, {});
  responder(200, { preferred_username: quien, email: quien + '@example.test', groups: grupos[quien] });
});

module.exports = { LLAVES, ESTADO, sindri, tareas, mail, keycloak };
