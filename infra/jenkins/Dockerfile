# Imagen de Jenkins con las herramientas del pipeline ya instaladas.
# Se construye fuera de Jenkins (Kaniko Job) y se publica en Zot.
FROM node:22-bookworm-slim AS node
FROM gcr.io/kaniko-project/executor:v1.23.2-debug AS kaniko

FROM jenkins/jenkins:lts-jdk21

USER root
RUN apt-get update && apt-get install -y --no-install-recommends git openssh-client && rm -rf /var/lib/apt/lists/*

COPY --from=node /usr/local/bin/node /usr/local/bin/node
COPY --from=node /usr/local/bin/npm /usr/local/bin/npm
COPY --from=node /usr/local/bin/npx /usr/local/bin/npx
COPY --from=node /usr/local/bin/corepack /usr/local/bin/corepack
COPY --from=node /usr/local/lib/node_modules /usr/local/lib/node_modules
RUN npm install -g pnpm@10.18.0

COPY --from=kaniko /kaniko /opt/kaniko
RUN ln -s /opt/kaniko /kaniko
RUN ssh-keyscan github.com >> /etc/ssh/ssh_known_hosts

USER jenkins
