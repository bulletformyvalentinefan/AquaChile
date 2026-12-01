# Imagen del backend para k3s (arm64/amd64).
# Bun solo instala y compila; el runtime sigue siendo Node.
FROM mirror.gcr.io/oven/bun:1.4.5-alpine AS base
WORKDIR /repo

# Dependencias de build (incluye TypeScript).
FROM base AS build
COPY package.json bun.lock bunfig.toml ./
COPY backend/package.json ./backend/package.json
COPY frontend/package.json ./frontend/package.json
COPY asistente/package.json ./asistente/package.json
COPY backend ./backend
# Hoisted deja un node_modules plano, sin el store de pnpm; se eliminan los
# .bin después de compilar para reducir la imagen.
RUN bun install --frozen-lockfile --filter backend \
  && bun --filter backend build \
  && rm -rf node_modules/.bin

# Dependencias de producción, sin TypeScript ni herramientas de test.
FROM base AS prod-deps
COPY package.json bun.lock bunfig.toml ./
COPY backend/package.json ./backend/package.json
COPY frontend/package.json ./frontend/package.json
COPY asistente/package.json ./asistente/package.json
RUN bun install --frozen-lockfile --production --filter backend \
  && rm -rf node_modules/.bin

FROM mirror.gcr.io/library/node:22-alpine AS runtime
ENV NODE_ENV=production
WORKDIR /app

COPY --from=prod-deps /repo/node_modules ./node_modules
COPY --from=build /repo/backend/package.json ./backend/package.json
COPY --from=build /repo/backend/dist ./backend/dist
COPY backend/certs ./backend/certs

USER node
WORKDIR /app/backend
EXPOSE 3000
CMD ["node", "dist/server.js"]
