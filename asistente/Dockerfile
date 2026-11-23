# Imagen del pod interno del asistente (arm64/amd64).
# Requiere `pnpm --filter asistente build` antes de construir la imagen:
# el código JavaScript se compila en el host/CI y aquí solo se instalan
# dependencias de producción. Así el build arm64 no ejecuta pnpm/tsc bajo QEMU.
FROM node:22-alpine AS prod-deps
RUN corepack enable && corepack prepare pnpm@10.18.0 --activate
WORKDIR /repo
COPY pnpm-workspace.yaml pnpm-lock.yaml package.json ./
COPY backend/package.json ./backend/package.json
COPY frontend/package.json ./frontend/package.json
COPY asistente/package.json ./asistente/package.json
RUN pnpm install --frozen-lockfile --prod --filter asistente

FROM node:22-alpine AS runtime
ENV NODE_ENV=production
WORKDIR /app

COPY --from=prod-deps /repo/node_modules ./node_modules
COPY --from=prod-deps /repo/asistente/node_modules ./asistente/node_modules
COPY asistente/package.json ./asistente/package.json
COPY asistente/dist ./asistente/dist

USER node
WORKDIR /app/asistente
EXPOSE 8080
CMD ["node", "dist/server.js"]
