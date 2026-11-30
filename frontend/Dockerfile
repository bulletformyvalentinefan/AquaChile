# Imagen del frontend: build de Vite + nginx sin privilegios.
FROM mirror.gcr.io/library/node:22-alpine AS build
RUN corepack enable && corepack prepare pnpm@10.18.0 --activate
WORKDIR /repo

COPY pnpm-workspace.yaml pnpm-lock.yaml package.json ./
COPY backend/package.json ./backend/package.json
COPY frontend/package.json ./frontend/package.json
COPY asistente/package.json ./asistente/package.json
COPY frontend ./frontend

ARG VITE_API_URL=""
ARG VITE_GOOGLE_CALENDAR_CLIENT_ID=""
ENV VITE_API_URL=$VITE_API_URL
ENV VITE_GOOGLE_CALENDAR_CLIENT_ID=$VITE_GOOGLE_CALENDAR_CLIENT_ID
# Kaniko no puede guardar los symlinks de .pnpm ni de .bin; hoisted deja un
# node_modules plano y se eliminan los .bin después de compilar.
RUN corepack pnpm install --frozen-lockfile --node-linker=hoisted --filter frontend \
  && corepack pnpm --filter frontend build \
  && rm -rf node_modules/.bin

FROM mirror.gcr.io/nginxinc/nginx-unprivileged:stable-alpine
COPY frontend/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /repo/frontend/dist /usr/share/nginx/html
EXPOSE 8080
