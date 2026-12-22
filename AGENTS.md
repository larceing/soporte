# Guía para agentes (larceing/soporte)

Odin: incidencias, documentación y horas. Interfaz y documentación en español; las pantallas, también en inglés.

- **La referencia es el framework, nunca otra app.** Lo que falte se añade antes al framework.
- **Las conexiones no se rompen.** Direcciones, llaves, formatos e ids con las otras apps son los de
  `portal/tests/contrato/esperado.json`. Ese fichero no se vuelve a grabar para que pase una prueba.
- Las llaves guardadas no se borran ni se piden otra vez al cambiar otra cosa, no salen al navegador y no
  se escriben en registros, pruebas ni documentos.
- El servidor va por módulos en `portal/src/modulos/<módulo>/`: `rutas.js` solo recibe y responde; las reglas,
  en los demás ficheros. Lo común está en `portal/src/plataforma/`.
- Los errores son `ErrorUsuario(mensaje, estado, clave)`, con una clave estable.
- El esquema solo cambia con una migración nueva en `portal/src/datos/migraciones/`, hacia delante y
  compatible con la versión anterior. Nunca se edita una ya publicada.
- Los trabajos de fondo van con `conBloqueo`: uno solo aunque haya dos copias.
- La API vive en `/api/v1/` y, por compatibilidad, en `/api/`. Se describe sola en `/api/v1/openapi.json`.
- Las pantallas usan rutas relativas y a todo el ancho; cada texto va en `i18n/es.ts` y `en.ts`.
- Se miran en 320, 390, 820 y 1366 px, en claro y en oscuro.
- Datos de ejemplo siempre inventados. DEV antes que PRO; a PRO, con copia de la base y el sí del responsable.
- Antes de subir: `npm run lint`, `npm run cobertura` en `portal/` y `npm test`, `npm run build` en `portal/interfaz/`.

## Excepciones al estándar

- MariaDB en vez de Postgres: los datos ya están ahí y moverlos es otro trabajo.
- Puerto 3000 y dirección `/soporte/`: son los de siempre y otras apps los usan.
- Las llaves de las conexiones se guardan como hasta ahora: cifrarlas impediría volver a la versión anterior.
- El MCP escribe con `odin_cambiar` sin `confirmado: true`, para no romper a los agentes que ya lo usan.
- Solo entra quien administra la app: no hay vista de cliente. Tampoco campana de avisos: no hay nada que avisar.
