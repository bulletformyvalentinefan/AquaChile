# Infraestructura CI/CD en k3s

Flujo después del corte:

```
push a main
  -> webhook de GitHub
  -> Jenkins (agente Node + Kaniko)
  -> registry Zot local
  -> Flux detecta el tag numérico
  -> fluxcdbot actualiza k8s/*/deployment.yaml en GitHub
  -> Flux aplica el rollout
```

Jenkins no escribe en GitHub. Solo clona con una deploy key de lectura y publica
imágenes en el registry local.

## 1. Registry Zot

Namespace: `registry`.

- `zot` escucha en `10.20.0.8:30500`.
- Guarda las **2 versiones numéricas más recientes** por imagen.
- La versión anterior queda como respaldo.
- No se publica el tag `latest`; Flux usa solo tags numéricos.
- GC diario entre 03:00 y 06:00 UTC.

### Autenticación

Zot permite lectura anónima (los pods y Flux descargan sin secretos) y exige
credenciales para publicar. El hash del usuario `jenkins` vive en el Secret
`zot-htpasswd` (namespace `registry`) y Jenkins publica con el Secret
`zot-push` (namespace `jenkins`). Esos Secret no se versionan.

### Permitir el registry HTTP en k3s

Este paso requiere `sudo` y reinicia k3s:

```bash
sudo install -m 600 infra/registry/registries.yaml /etc/rancher/k3s/registries.yaml
sudo systemctl restart k3s
```

Comprobar:

```bash
sudo cat /etc/rancher/k3s/registries.yaml
kubectl get nodes
```

## 2. Jenkins

Namespace: `jenkins`.

- Imagen `jenkins/jenkins:lts-jdk21`.
- PVC de 20 Gi.
- Agentes efímeros con `node:22-alpine` y Kaniko `v1.24.0-debug`.
- Job `aquachile-main` con trigger `githubPush()`.

### Crear el Secret de Jenkins

Primero crea los namespaces:

```bash
kubectl create namespace registry --dry-run=client -o yaml | kubectl apply -f -
kubectl create namespace jenkins --dry-run=client -o yaml | kubectl apply -f -
```

Luego el Secret:

```bash
read -rsp "Password admin de Jenkins: " JENKINS_ADMIN_PASSWORD; echo
WEBHOOK_SECRET=$(openssl rand -hex 32)
GH_KEY=/tmp/jenkins-aquachile
ssh-keygen -t ed25519 -N '' -C 'jenkins-aquachile' -f "$GH_KEY" >/dev/null

kubectl -n jenkins create secret generic jenkins-secrets \
  --from-literal=JENKINS_ADMIN_PASSWORD="$JENKINS_ADMIN_PASSWORD" \
  --from-literal=GITHUB_DEPLOY_KEY="$(cat "$GH_KEY")" \
  --from-literal=GITHUB_WEBHOOK_SECRET="$WEBHOOK_SECRET" \
  --from-literal=VITE_GOOGLE_CALENDAR_CLIENT_ID="TU_CLIENT_ID.apps.googleusercontent.com" \
  --dry-run=client -o yaml | kubectl apply -f -

cat "$GH_KEY.pub"
echo "WEBHOOK_SECRET=$WEBHOOK_SECRET"
```

Agregar la clave pública como **Deploy key de solo lectura** en GitHub:

```bash
gh repo deploy-key add "$GH_KEY.pub" \
  --repo bulletformyvalentinefan/AquaChile \
  --title 'Jenkins k3s (lectura)'
```

Guardar el valor de `WEBHOOK_SECRET`; se pega en GitHub al crear el webhook.

### Aplicar la infraestructura

```bash
kubectl apply -k infra
kubectl -n registry rollout status deploy/zot
kubectl -n jenkins rollout status deploy/jenkins
```

## 3. Cloudflare Tunnel

Agregar en el túnel `server-tunnel`:

- Hostname: `jenkins.plop.blog`
- Service: `http://localhost:80`

Proteger la UI con Cloudflare Access. El path `/github-webhook/` debe quedar
accesible para GitHub; si Access no permite exceptuar una ruta, crear un segundo
hostname `jenkins-hook.plop.blog` que solo exponga `/github-webhook/`.

Comprobar el Ingress desde el servidor:

```bash
curl -I -H 'Host: jenkins.plop.blog' http://10.20.0.8/login
```

## 4. Webhook de GitHub

- Payload URL: `https://jenkins.plop.blog/github-webhook/`
- Content type: `application/json`
- Secret: el valor de `WEBHOOK_SECRET`
- Evento: solo `push`

## 5. Corte de Flux

Después de que k3s pueda descargar del registry y Jenkins haya publicado el
primer build:

1. Aplicar `clusters/k3s/aquachile-image-automation.yaml` con el registry local.
2. Verificar que Flux resuelva los tags:

```bash
flux -n flux-system get image repositories
flux -n flux-system get image policies
flux -n flux-system get image update automations
```

3. Verificar el rollout:

```bash
kubectl -n aquachile rollout status deploy/aquachile-api
kubectl -n aquachile rollout status deploy/aquachile-web
kubectl -n aquachile rollout status deploy/aquachile-asistente
```

## 6. Limpieza

- Desactivar GitHub Actions en Settings -> Actions -> General.
- Eliminar `.github/workflows/ci.yml` y `docker-publish.yml`.
- Después de validar, borrar los paquetes viejos de GHCR.

## Rollback

Zot conserva la versión anterior. Para volver atrás:

1. Borrar el tag malo del registry, o pausar la automatización de imágenes de
   Flux y fijar el tag anterior en el deployment.
2. Reconciliar Flux o reiniciar el deployment.

## Notas

- `10.20.0.8` es la IP privada del nodo. Si se reconstruye la instancia con otra
  IP, actualizar `clusters/k3s/aquachile-image-automation.yaml`, `k8s/*/deployment.yaml`
  y `/etc/rancher/k3s/registries.yaml`.
- Jenkins no necesita token de escritura de GitHub; solo la deploy key de lectura.
- El webhook no consume minutos de Actions.
