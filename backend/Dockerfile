# Imagen del backend para k3s (arm64/amd64).
FROM mirror.gcr.io/library/node:22-alpine AS base
RUN corepack enable && corepack prepare pnpm@10.18.0 --activate
WORKDIR /repo

# Dependencias de build (incluye TypeScript).
FROM base AS build
COPY pnpm-workspace.yaml pnpm-lock.yaml package.json ./
COPY backend/package.json ./backend/package.json
COPY frontend/package.json ./frontend/package.json
COPY asistente/package.json ./asistente/package.json
COPY backend ./backend
# Kaniko no puede guardar los symlinks de .pnpm ni de .bin; hoisted deja un
# node_modules plano y se eliminan los .bin después de compilar.
RUN corepack pnpm install --frozen-lockfile --node-linker=hoisted --filter backend \
  && corepack pnpm --filter backend build \
  && rm -rf node_modules/.bin

# Dependencias de producción, sin TypeScript ni herramientas de test.
FROM base AS prod-deps
COPY pnpm-workspace.yaml pnpm-lock.yaml package.json ./
COPY backend/package.json ./backend/package.json
COPY frontend/package.json ./frontend/package.json
COPY asistente/package.json ./asistente/package.json
RUN corepack pnpm install --frozen-lockfile --prod --node-linker=hoisted --filter backend \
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
