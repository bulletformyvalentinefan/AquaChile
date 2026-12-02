# Imagen del frontend: build de Vite con Bun + nginx sin privilegios.
FROM docker.io/oven/bun:1.4.5-alpine AS build
WORKDIR /repo

COPY package.json bun.lock bunfig.toml ./
COPY backend/package.json ./backend/package.json
COPY frontend/package.json ./frontend/package.json
COPY asistente/package.json ./asistente/package.json
COPY frontend ./frontend

ARG VITE_API_URL=""
ARG VITE_GOOGLE_CALENDAR_CLIENT_ID=""
ARG VITE_TURNSTILE_SITE_KEY=""
ENV VITE_API_URL=$VITE_API_URL
ENV VITE_GOOGLE_CALENDAR_CLIENT_ID=$VITE_GOOGLE_CALENDAR_CLIENT_ID
ENV VITE_TURNSTILE_SITE_KEY=$VITE_TURNSTILE_SITE_KEY
# Hoisted deja un node_modules plano, sin el store de pnpm; se eliminan los
# .bin después de compilar para reducir la imagen.
RUN bun install --frozen-lockfile --filter frontend \
  && bun --filter frontend build \
  && rm -rf node_modules/.bin

FROM docker.io/nginxinc/nginx-unprivileged:stable-alpine
COPY frontend/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /repo/frontend/dist /usr/share/nginx/html
EXPOSE 8080
