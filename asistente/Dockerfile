# Imagen del pod interno del asistente (arm64/amd64).
# El build de TypeScript se hace dentro de la imagen para no depender de un
# `dist` previo en el workspace de Jenkins.
FROM mirror.gcr.io/library/node:22-alpine AS build
RUN corepack enable && corepack prepare pnpm@10.18.0 --activate
WORKDIR /repo
COPY pnpm-workspace.yaml pnpm-lock.yaml package.json ./
COPY backend/package.json ./backend/package.json
COPY frontend/package.json ./frontend/package.json
COPY asistente/package.json ./asistente/package.json
COPY asistente ./asistente
# Kaniko no puede guardar los symlinks de .pnpm ni de .bin; hoisted deja un
# node_modules plano y se eliminan los .bin después de compilar.
RUN corepack pnpm install --frozen-lockfile --node-linker=hoisted --filter asistente \
  && corepack pnpm --filter asistente build \
  && rm -rf node_modules/.bin

FROM mirror.gcr.io/library/node:22-alpine AS prod-deps
RUN corepack enable && corepack prepare pnpm@10.18.0 --activate
WORKDIR /repo
COPY pnpm-workspace.yaml pnpm-lock.yaml package.json ./
COPY backend/package.json ./backend/package.json
COPY frontend/package.json ./frontend/package.json
COPY asistente/package.json ./asistente/package.json
RUN corepack pnpm install --frozen-lockfile --prod --node-linker=hoisted --filter asistente \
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
