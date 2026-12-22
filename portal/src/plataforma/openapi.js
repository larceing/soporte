// La API descrita en OpenAPI, sacada de las rutas que hay montadas: no se puede quedar atrás.
const ERROR = {
  type: 'object',
  properties: { ok: { type: 'boolean' }, error: { type: 'string' }, clave: { type: 'string' }, peticion: { type: 'string' } }
};

function openapi(rutas, version, prefijo) {
  const paths = {};
  for (const { metodo, ruta } of rutas) {
    const parametros = [...ruta.matchAll(/:(\w+)(\([^)]*\))?/g)].map(m => m[1]);
    const direccion = ruta.replace(/:(\w+)(\([^)]*\))?/g, '{$1}');
    const escribe = metodo !== 'GET' && metodo !== 'DELETE';
    paths[direccion] = {
      ...paths[direccion],
      [metodo.toLowerCase()]: {
        tags: [direccion.split('/')[1]],
        parameters: parametros.map(name => ({ name, in: 'path', required: true, schema: { type: 'string' } })),
        ...(escribe ? { requestBody: { content: { 'application/json': { schema: { type: 'object' } } } } } : {}),
        responses: {
          200: { description: 'Correcto' },
          default: { description: 'Error', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } }
        }
      }
    };
  }
  return {
    openapi: '3.1.0',
    info: { title: 'Odin', version },
    servers: [{ url: prefijo + '/api/v1' }],
    security: [{ sesion: [] }, { llave: [] }],
    components: {
      schemas: { Error: ERROR },
      securitySchemes: { sesion: { type: 'apiKey', in: 'cookie', name: 'ha_sesion' }, llave: { type: 'http', scheme: 'bearer' } }
    },
    paths
  };
}

module.exports = { openapi };
