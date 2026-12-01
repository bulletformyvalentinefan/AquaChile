# Imagen del pod interno del asistente (arm64/amd64).
# El build de TypeScript se hace dentro de la imagen para no depender de un
# `dist` previo en el workspace de Jenkins.
# Bun solo instala y compila; el runtime sigue siendo Node.
FROM mirror.gcr.io/oven/bun:1.4.5-alpine AS build
WORKDIR /repo
COPY package.json bun.lock bunfig.toml ./
COPY backend/package.json ./backend/package.json
COPY frontend/package.json ./frontend/package.json
COPY asistente/package.json ./asistente/package.json
COPY asistente ./asistente
# Hoisted deja un node_modules plano, sin el store de pnpm; se eliminan los
# .bin después de compilar para reducir la imagen.
RUN bun install --frozen-lockfile --filter asistente \
  && bun --filter asistente build \
  && rm -rf node_modules/.bin

FROM mirror.gcr.io/oven/bun:1.4.5-alpine AS prod-deps
WORKDIR /repo
COPY package.json bun.lock bunfig.toml ./
COPY backend/package.json ./backend/package.json
COPY frontend/package.json ./frontend/package.json
COPY asistente/package.json ./asistente/package.json
RUN bun install --frozen-lockfile --production --filter asistente \
  && rm -rf node_modules/.bin

FROM mirror.gcr.io/library/node:22-alpine AS runtime
ENV NODE_ENV=production
WORKDIR /app

COPY --from=prod-deps /repo/node_modules ./node_modules
COPY asistente/package.json ./asistente/package.json
COPY --from=build /repo/asistente/dist ./asistente/dist

USER node
WORKDIR /app/asistente
EXPOSE 8080
CMD ["node", "dist/server.js"]
