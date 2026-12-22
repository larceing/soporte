# Las pantallas no dependen de la arquitectura: se construyen una sola vez.
FROM --platform=$BUILDPLATFORM node:22-alpine AS interfaz
WORKDIR /portal/interfaz
COPY interfaz/package.json interfaz/package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY interfaz ./
RUN npm run build

FROM node:22-alpine
WORKDIR /app
ENV NODE_ENV=production TZ=Europe/Madrid

COPY package.json package-lock.json ./
RUN npm ci --omit=dev --no-audit --no-fund && npm cache clean --force

COPY server.js ./
COPY src ./src
COPY scripts ./scripts
COPY --from=interfaz /portal/web ./web

# Versión de la imagen (la pone GitHub Actions: sha-1a2b3c4, v1.2.0). La
# devuelve /version/, que es lo que mira el servidor DEV/PRO.
ARG APP_VERSION=local
ENV APP_VERSION=$APP_VERSION
LABEL org.opencontainers.image.version=$APP_VERSION

USER node
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=60s CMD wget -qO- http://127.0.0.1:${PORT:-3000}/version/ >/dev/null || exit 1
CMD ["node", "server.js"]
