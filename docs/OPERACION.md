# Operación y despliegue

Guía para desplegar, actualizar y diagnosticar AquaChile en el clúster k3s de Oracle Cloud (arm64). El sitio público es `https://aquachile.plop.blog`.

> Los comandos usan `sudo kubectl` porque el kubeconfig de k3s pertenece a root. Si copiaste `/etc/rancher/k3s/k3s.yaml` a `~/.kube/config`, puedes quitar `sudo`.

## 1. Arquitectura

```text
Cloudflare (TLS público)
        │ Tunnel
        ▼
cloudflared (namespace kube-system, hostNetwork)
        │ http://localhost:80
        ▼
Traefik Ingress (k3s)
   ├── /      → aquachile-web  (nginx, :8080)
   └── /api   → aquachile-api  (Express, :3000) → PostgreSQL Supabase
                     │
                     └── interno → aquachile-asistente (ClusterIP, :8080) → OpenCode Go / OpenRouter
```

| Componente | Namespace | Réplicas | Notas |
|---|---|---|---|
| `aquachile-web` | `aquachile` | 1 | nginx sin privilegios, sirve el build de Vite. |
| `aquachile-api` | `aquachile` | 2 | Única capa con acceso a PostgreSQL. |
| `aquachile-asistente` | `aquachile` | 1 | ClusterIP sin Ingress; no accede a la base. |
| `zot` | `registry` | 1 | Registry local en `10.20.0.8:30500`, sin autenticación. |
| `jenkins` | `jenkins` | 1 | Construye y publica imágenes con Kaniko. |
| Flux | `flux-system` | — | Reconciliación de `k8s/` y automatización de tags. |

- El frontend usa rutas relativas `/api`; no hay CORS ni URLs de `localhost` en la imagen.
- El asistente solo recibe tráfico desde la API.
- Cloudflare termina el TLS; el Ingress no define TLS.
- Microsoft Graph y Google Calendar son integraciones opcionales.

## 2. Flujo de despliegue

```text
push a main
  → webhook de GitHub
  → Jenkins ejecuta tests y build
  → Kaniko publica las tres imágenes en Zot
  → Flux detecta el tag numérico
  → ImageUpdateAutomation actualiza k8s/*/deployment.yaml en main
  → Flux aplica el rollout
```

Jenkins no escribe en GitHub: clona con una deploy key de lectura y publica imágenes en el registry local. El job se define en `Jenkinsfile` y el Job aislado de Kaniko en `scripts/kaniko-job.sh`.

- Kaniko corre en un Job aparte con `hostNetwork`; no reemplaza el rootfs de Jenkins.
- Las imágenes base se bajan de Docker Hub (`docker.io`).
- Zot conserva los **2 tags numéricos más recientes** por imagen: la versión actual y la anterior. No se publica `latest`.
- El registry solo escucha en la IP privada del nodo; no usa secretos de pull.

### Jenkins y webhook

- Namespace `jenkins`; job `aquachile-main` con trigger `githubPush()`.
- Webhook: `https://jenkins.plop.blog/github-webhook/`, content type `application/json`, evento `push` y el secret de `jenkins-secrets`.
- Jenkins entra por Cloudflare Tunnel (`jenkins.plop.blog` → `http://localhost:80`) y se protege con Cloudflare Access; el path del webhook debe quedar accesible.
- La deploy key de GitHub es de solo lectura. Jenkins no escribe en GitHub.

### Flux

- `clusters/k3s/flux-system/`: bootstrap de Flux.
- `clusters/k3s/aquachile-kustomization.yaml`: reconcilia `k8s/`.
- `clusters/k3s/infra-kustomization.yaml`: reconcilia `infra/`.
- `clusters/k3s/aquachile-image-automation.yaml`: escanea Zot y reescribe los tags en `k8s/*/deployment.yaml`.
- Comprobar: `flux get image repositories`, `flux get image policies`, `flux get image update automations` y `flux get kustomizations`.

## 3. Prerrequisitos del clúster

1. **Namespaces** `aquachile`, `registry` y `jenkins`.
2. **Registry accesible por HTTP desde k3s.** `/etc/rancher/k3s/registries.yaml`:

   ```yaml
   mirrors:
     "10.20.0.8:30500":
       endpoint:
         - "http://10.20.0.8:30500"
   ```

   Después: `sudo systemctl restart k3s`.
3. **Jenkins** con deploy key de lectura y secreto del webhook; ver `infra/`.
4. **Flux** instalado según `clusters/k3s/`.

Si la instancia se reconstruye con otra IP privada, actualiza `10.20.0.8` en `clusters/k3s/aquachile-image-automation.yaml`, en `k8s/*/deployment.yaml` y en `registries.yaml`.

## 4. Secretos

No se versionan valores reales. Los ejemplos viven en `k8s/*/secret.example.yaml`.

| Secret | Namespace | Claves |
|---|---|---|
| `aquachile-secrets` | `aquachile` | `DATABASE_URL`, `AZURE_TENANT_ID`, `AZURE_CLIENT_ID`, `AZURE_CLIENT_SECRET`, `BREVO_API_KEY`, `BREVO_WEBHOOK_TOKEN`. |
| `aquachile-asistente-secrets` | `aquachile` | `OPENCODE_API_KEY`, `OPENROUTER_API_KEY` (opcional), `ASISTENTE_INTERNAL_TOKEN`. |
| `jenkins-secrets` | `jenkins` | `JENKINS_ADMIN_PASSWORD`, `GITHUB_DEPLOY_KEY`, `GITHUB_WEBHOOK_SECRET`, `VITE_GOOGLE_CALENDAR_CLIENT_ID`. |

Crear los secretos de la aplicación:

```bash
sudo kubectl -n aquachile create secret generic aquachile-secrets \
  --from-literal=DATABASE_URL='postgresql://...' \
  --from-literal=AZURE_TENANT_ID='...' \
  --from-literal=AZURE_CLIENT_ID='...' \
  --from-literal=AZURE_CLIENT_SECRET='...' \
  --from-literal=BREVO_API_KEY='...' \
  --from-literal=BREVO_WEBHOOK_TOKEN='...'

sudo kubectl -n aquachile create secret generic aquachile-asistente-secrets \
  --from-literal=OPENCODE_API_KEY='oc_sk_...' \
  --from-literal=OPENROUTER_API_KEY='sk-or-v1-...' \
  --from-literal=ASISTENTE_INTERNAL_TOKEN="$(openssl rand -hex 32)"
```

- El backend solo toma `ASISTENTE_INTERNAL_TOKEN` de `aquachile-asistente-secrets`; las API keys del LLM quedan en el pod del asistente.
- En producción el backend falla al arrancar si faltan `DATABASE_URL` o las tres variables de Azure.
- `OPENROUTER_API_KEY` es opcional si la cadena usa solo OpenCode Go.

## 5. Despliegue inicial

```bash
sudo kubectl apply -f k8s/namespace.yaml
sudo kubectl apply -k k8s
sudo kubectl -n aquachile get pods,svc,ingress
```

Espera a que `aquachile-api`, `aquachile-web` y `aquachile-asistente` estén `Running` y `Ready`.

Verificación:

```bash
curl https://aquachile.plop.blog/api/salud
# {"ok":true,"servicio":"aquachile-api"}

curl https://aquachile.plop.blog/api/salud/ready
# {"ok":true,"base":"ok"}

sudo kubectl -n aquachile port-forward svc/aquachile-asistente 8080:8080
curl http://localhost:8080/salud
# {"ok":true,"servicio":"aquachile-asistente","sanitizacion":"siempre_activa"}
```

`/api/salud/ready` responde `503` si la base no está disponible. `/salud/ready` del asistente responde `503` si no hay ninguna API key de LLM configurada.

## 6. Actualizar una versión

Con Flux activo, Git es la fuente de verdad. No edites tags ni ConfigMaps a mano como cambio permanente: Flux puede revertirlos.

1. Fusiona el cambio en `main`.
2. Jenkins publica un tag numérico nuevo.
3. Flux actualiza los manifiestos y aplica el rollout.

Verificación:

```bash
sudo kubectl -n flux-system get imagepolicies,imageupdateautomations
sudo kubectl -n aquachile get deploy -o wide
sudo kubectl -n aquachile get pods
```

Para un despliegue manual, solo con Flux pausado o ausente:

```bash
sudo kubectl -n aquachile set image deployment/aquachile-api \
  api=10.20.0.8:30500/aquachile-api:<tag>
sudo kubectl -n aquachile rollout status deployment/aquachile-api
```

## 7. Rollback

Zot conserva la versión anterior. Opciones:

1. **Flux:** pausa la automatización de imágenes y fija el tag anterior en el deployment; luego reconcilia o reinicia el rollout.
2. **Manual:** `kubectl rollout undo deployment/aquachile-api -n aquachile`.
3. **Git:** revierte el commit que cambió el tag y deja que Flux reconcilie.

No borres el tag anterior de Zot hasta confirmar que el nuevo despliegue es estable.

## 8. Base de datos y migraciones

El esquema vive en `supabase/migrations/` y los datos sintéticos en `supabase/seed.sql`. La contraseña se toma de `backend/.env`.

```bash
set -a
source backend/.env
set +a

export SUPABASE_DB_PASSWORD="$DATABASE_PASSWORD"
bunx supabase@2.122.0 link --project-ref <project-ref>
bunx supabase@2.122.0 db push --linked --dry-run
bunx supabase@2.122.0 db push --linked
```

No ejecutes `supabase db reset` esperando afectar la base remota. Revisa el detalle en [supabase/README.md](../supabase/README.md).

## 9. Diagnóstico rápido

| Síntoma | Causa probable |
|---|---|
| `404` en el dominio | Falta el Ingress o el host no coincide. Revisa `kubectl -n aquachile get ingress`. |
| `502` desde Cloudflare | `cloudflared` o Traefik no están disponibles. Revisa sus logs. |
| `Invalid tunnel secret` | Token del túnel desactualizado. |
| `ImagePullBackOff` | El registry local no es accesible desde el nodo. |
| `/api/salud/ready` en `503` | `DATABASE_URL` incorrecta, Supabase caído o TLS. |
| Asistente en `503` | Sin API key de LLM o proveedor caído. |
| `CrashLoopBackOff` | Revisa `kubectl -n aquachile logs deploy/aquachile-api`. |

Comandos útiles:

```bash
sudo kubectl -n flux-system get gitrepositories,kustomizations,imagepolicies,imageupdateautomations
sudo kubectl -n aquachile logs deploy/aquachile-api --tail=100
sudo kubectl -n aquachile logs deploy/aquachile-asistente --tail=100
sudo kubectl -n jenkins get jobs,pods
```

## 10. Notas operativas

- **Réplicas:** la API corre con 2 réplicas. Correo y outbox usan bloqueo; las suscripciones Graph, transcripciones, informes IA y reconciliación pueden duplicarse. Para producción conviene un worker con liderazgo único.
- **Rate limiting:** los contadores viven en memoria por pod. No se comparten entre réplicas ni sobreviven reinicios.
- **`TRUST_PROXY`:** acepta IP/CIDR explícitos, no un número de saltos. Sin configurar, se ignora `X-Forwarded-For` y las cuotas se comparten por IP de conexión.
- **NetworkPolicy:** el puerto 3000 solo acepta tráfico desde Traefik. Requiere un CNI que aplique políticas.
- **Google Calendar:** el frontend necesita `VITE_GOOGLE_CALENDAR_CLIENT_ID` en tiempo de build; el origen público debe estar autorizado en Google Cloud.
- **TLS de Supabase:** `backend/certs/supabase-ca-2021.crt` es la CA raíz que usa `pg` para validar TLS. Si Supabase cambia la CA o falla la validación, reemplaza el certificado; no desactives la verificación.
- **Jobs de Kaniko:** si falla la descarga de una imagen base, revisa la cuota del registry de origen y reintenta el build.
- **Secretos:** no subas `backend/.env`, `frontend/.env` ni manifiestos `secret.yaml` reales.
