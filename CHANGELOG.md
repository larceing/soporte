# Cambios

Formato [Keep a Changelog](https://keepachangelog.com/es-ES/1.1.0/).

## [Sin publicar]

### Añadido
- Ajustes → Compartir → Quién trabaja aparte: se pone a otra persona a trabajar solo con lo suyo, sin esperar
  a que ponga su llave de Sindri.

### Cambiado
- El código se ha rehecho con el framework: servidor por módulos y pantallas en React, en español e inglés,
  en claro y oscuro, para móvil, tableta y ordenador. Mismas direcciones, llaves, datos y funciones.
- Las migraciones de la base tienen número y se aplican una sola vez.
- La API está también en `/api/v1/`, con su descripción en `/api/v1/openapi.json`.
- La base de datos puede ir solo en la red privada de su instalación (`BD_PRIVADA=1`), fuera de la que comparten las apps.
- La sesión dura 12 horas y con Keycloak el permiso se vuelve a mirar cada 15 minutos.

### Añadido
- Registro de quién cambia qué (`ha_auditoria`) y `/api/health`.

### Corregido
- Cambiar la dirección de una conexión ya no borra su llave.
- Las llaves de agente ya no llegan a la cuenta ni a las conexiones escribiendo la ruta con mayúsculas o
  con una barra al final.
