// Odin como aplicación web: seguridad, entrada, API y pantallas.
const path = require('path');
const express = require('express');
const { VERSION, entorno } = require('./config');
const api = require('./api');
const agentes = require('./modulos/agentes/agentes');
const auth = require('./modulos/cuenta/cuenta');
const sso = require('./modulos/cuenta/sso');
const { responder, manejador } = require('./plataforma/errores');
const { prefijoDe, portadaDe, conPrefijo } = require('./plataforma/prefijo');
const { openapi } = require('./plataforma/openapi');
const registro = require('./plataforma/registro');
const { salud } = require('./plataforma/salud');
const { cabeceras, soloPropias } = require('./plataforma/seguridad');
const { ruta } = require('./plataforma/util');

// La interfaz ya construida (interfaz/ → npm run build).
const WEB = path.join(__dirname, '..', 'web');

function crear() {
  const app = express();
  app.disable('x-powered-by');
  // Proxies por delante: de ello depende que req.ip sea la del navegador, que es lo que limita
  // los intentos de entrada.
  app.set('trust proxy', Number(process.env.PORTAL_PROXIES) || 1);

  // Las redirecciones salen con el prefijo de la petición.
  app.use((req, res, next) => {
    req.prefijo = prefijoDe(req);
    const redirigir = res.redirect.bind(res);
    res.redirect = /** @type {any} */ ((status, url) => {
      if (url === undefined) { url = status; status = 302; }
      return redirigir(status, conPrefijo(req.prefijo, url));
    });
    next();
  });
  app.use(registro.peticiones);
  app.use(cabeceras(process.env.PORTAL_COOKIE_SECURE === '1'));

  // La interfaz usa direcciones relativas: con barra final (/login/) se perderían.
  app.use((req, res, next) => {
    if (req.path.length > 1 && req.path.endsWith('/') && !req.path.startsWith('/api/') && req.path !== '/version/') {
      const consulta = req.url.indexOf('?');
      return res.redirect(308, '/' + req.path.replace(/^\/+|\/+$/g, '') + (consulta > -1 ? req.url.slice(consulta) : ''));
    }
    next();
  });

  // Lo que mira el servidor: la versión y cómo está.
  app.get('/version', (req, res) => res.json({ version: VERSION }));
  app.get('/api/health', ruta(salud));

  // Los adjuntos viajan en base64 dentro del JSON: solo esa ruta admite cuerpos grandes.
  app.use(/^\/api(\/v1)?\/incidencias\/\d+\/adjuntos$/, express.json({ limit: '15mb' }));
  app.use(express.json({ limit: '200kb' }));
  app.use('/api', soloPropias);

  // Entrada.
  app.get('/login', ruta(async (req, res) => {
    if (await auth.usuarioDeSesion(req)) return res.redirect('/');
    if (sso.activo()) return auth.irAKeycloak(req, res);
    pantalla(req, res);
  }));
  app.get('/sso', ruta(auth.vueltaDeKeycloak));
  app.get('/restablecer', (req, res) => (sso.activo() ? res.redirect('/login') : pantalla(req, res)));
  app.post('/api/login', ruta(auth.iniciarSesion));
  app.post('/api/recuperar', ruta(auth.pedirRecuperacion));
  app.post('/api/restablecer', ruta(auth.restablecer));
  app.post('/api/logout', ruta(auth.cerrarSesion));

  // Lo que la interfaz necesita antes de saber si hay sesión.
  app.get('/api/sesion', ruta(async (req, res) => {
    const u = await auth.usuarioDeSesion(req);
    res.json({
      app: 'Odin', version: VERSION, entorno: entorno(), portada: portadaDe(req.prefijo),
      auth: sso.activo() ? 'sso' : 'local', usuario: u ? { usuario: u.usuario, rol: u.rol } : null
    });
  }));

  // La API, en su dirección de siempre y en /api/v1.
  const conSesion = (req, res, next) => auth.requiereSesion(req, res, next).catch(next);
  const agente = agentes.router(api);
  app.get('/api/v1/openapi.json', conSesion, (req, res) => res.json(openapi(agentes.rutasDe(api), VERSION, req.prefijo)));
  for (const raiz of ['/api/v1', '/api']) {
    app.use(raiz + '/agente', conSesion, agente);
    app.use(raiz, conSesion, api);
  }

  // La interfaz: los ficheros con huella en el nombre no cambian; index.html se pide cada vez.
  app.use('/assets', express.static(path.join(WEB, 'assets'), { redirect: false, immutable: true, maxAge: '365d' }));
  app.use('/img', express.static(path.join(WEB, 'img'), { redirect: false, maxAge: '1h' }));
  app.get('/', pantalla);

  app.use((req, res) => responder(req, res, 404, 'No encontrado.', 'no_encontrado'));
  app.use(manejador(registro));
  return app;
}

function pantalla(req, res) {
  res.set('Cache-Control', 'no-cache');
  res.sendFile(path.join(WEB, 'index.html'));
}

module.exports = { crear };
