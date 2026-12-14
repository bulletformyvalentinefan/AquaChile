# Despliegue en k3s

Guía para publicar AquaChile en el clúster k3s de Oracle Cloud (arm64) y
exponerlo con Cloudflare Tunnel en `https://aquachile.plop.blog`.

> Los comandos usan `sudo kubectl` porque el `kubeconfig` de k3s pertenece a
> root. Si copias `/etc/rancher/k3s/k3s.yaml` a `~/.kube/config`, puedes quitar
> `sudo`.

## Arquitectura

```
Cloudflare (TLS público)
        │  Tunnel
        ▼
cloudflared (namespace kube-system, hostNetwork)
        │  http://localhost:80
        ▼
Traefik Ingress (k3s)
   ├── /       → aquachile-web  (nginx, :8080)
   └── /api    → aquachile-api  (Express, :3000) → PostgreSQL Supabase
                     │
                     └── interno → aquachile-asistente (ClusterIP, :8080) → OpenCode Go / OpenRouter
```

El pod `aquachile-asistente` no tiene Ingress: solo lo llama `aquachile-api`.


- El frontend usa rutas relativas (`/api/...`), por lo que no hay CORS ni URLs
  de `localhost` en la imagen.
- Las imágenes se publican en el registry local Zot para `linux/arm64`.
- La base de datos sigue siendo el proyecto de Supabase; el clúster ejecuta la
  API, el frontend y el pod interno del asistente.

## 1. Publicar las imágenes

Jenkins corre dentro del clúster y es el único que construye imágenes. El flujo
completo está en [`infra/README.md`](../../infra/README.md).

- Push a `main` → webhook de GitHub → job `aquachile-main`.
- GitHub Actions ejecuta la suite de seguridad, la cobertura de módulos críticos y `docs:check` en cada push/PR.
- Jenkins construye las imágenes con Node 22 arm64 nativo; la suite no se repite ahí.
- Kaniko publica las tres imágenes en el registry local Zot
  (`10.20.0.8:30500`).
- Kaniko corre en un Job aislado (`scripts/kaniko-job.sh`), no dentro del pod de
  Jenkins. El Job usa `hostNetwork`, monta el workspace del PVC y no puede
  reemplazar el rootfs de Jenkins.
- Las imágenes base se bajan de `mirror.gcr.io`; Docker Hub anónimo bloquea los
  pulls desde el pod.
- Flux detecta el tag numérico, actualiza los manifests en GitHub y aplica el
  rollout.

Zot conserva los 2 tags numéricos más recientes por imagen: la versión actual y
la anterior. No se publica `latest`.

El registry es privado: permite lectura anónima para que los pods y Flux
descarguen, pero exige credenciales para publicar. Solo Jenkins tiene el
Secret `zot-push`.

## 2. Crear el namespace y los secretos

```bash
cd ~/apps/aquachile
sudo kubectl apply -f k8s/namespace.yaml
```

Crea el secreto con la URL del **Session pooler** de Supabase y las credenciales
de Microsoft Graph. Si el Secret `aquachile-secrets` ya existe, salta este
bloque y usa el `patch` de más abajo.

```bash
read -rsp "DATABASE_URL: " DATABASE_URL; echo
read -rsp "AZURE_TENANT_ID: " AZURE_TENANT_ID; echo
read -rsp "AZURE_CLIENT_ID: " AZURE_CLIENT_ID; echo
read -rsp "AZURE_CLIENT_SECRET: " AZURE_CLIENT_SECRET; echo
sudo kubectl -n aquachile create secret generic aquachile-secrets \
  --from-literal=DATABASE_URL="$DATABASE_URL" \
  --from-literal=AZURE_TENANT_ID="$AZURE_TENANT_ID" \
  --from-literal=AZURE_CLIENT_ID="$AZURE_CLIENT_ID" \
  --from-literal=AZURE_CLIENT_SECRET="$AZURE_CLIENT_SECRET"
unset DATABASE_URL AZURE_TENANT_ID AZURE_CLIENT_ID AZURE_CLIENT_SECRET
```

Si el Secret ya existe, agrega solo las claves de Azure:

```bash
read -rsp "AZURE_TENANT_ID: " AZURE_TENANT_ID; echo
read -rsp "AZURE_CLIENT_ID: " AZURE_CLIENT_ID; echo
read -rsp "AZURE_CLIENT_SECRET: " AZURE_CLIENT_SECRET; echo
sudo kubectl -n aquachile patch secret aquachile-secrets --type merge \
  -p "{\"stringData\":{\"AZURE_TENANT_ID\":\"$AZURE_TENANT_ID\",\"AZURE_CLIENT_ID\":\"$AZURE_CLIENT_ID\",\"AZURE_CLIENT_SECRET\":\"$AZURE_CLIENT_SECRET\"}}"
unset AZURE_TENANT_ID AZURE_CLIENT_ID AZURE_CLIENT_SECRET
```

> El backend falla al arrancar en producción si faltan `AZURE_TENANT_ID`,
> `AZURE_CLIENT_ID` o `AZURE_CLIENT_SECRET`.

Crea los secretos del asistente (las claves reales no se suben al repo):

```bash
sudo kubectl -n aquachile create secret generic aquachile-asistente-secrets \
  --from-literal=OPENCODE_API_KEY='oc_sk_...' \
  --from-literal=OPENROUTER_API_KEY='sk-or-v1-...' \
  --from-literal=ASISTENTE_INTERNAL_TOKEN="$(openssl rand -hex 32)"
```

`OPENROUTER_API_KEY` es opcional si la cadena solo usa OpenCode Go.

El backend toma solo `ASISTENTE_INTERNAL_TOKEN` de ese secreto; no recibe las
API keys de los proveedores.

El registry permite lectura anónima. Los deployments descargan directamente
de `10.20.0.8:30500` y Flux lo usa sin `secretRef`; solo Jenkins publica con
credenciales.

El `CORS_ORIGIN` y el resto de variables no sensibles están en
`k8s/backend/configmap.yaml`.

Para Google Calendar, el frontend necesita `VITE_GOOGLE_CALENDAR_CLIENT_ID` en
tiempo de build. Jenkins lo pasa a Kaniko desde una variable global del job; si
no está definida, la imagen se construye sin Google Calendar y la tarjeta de
Ajustes muestra el aviso de configuración. El origen `https://aquachile.plop.blog`
debe estar autorizado en el cliente OAuth de Google Cloud.

## 3. Aplicar los manifiestos

```bash
sudo kubectl apply -k k8s
sudo kubectl -n aquachile get pods,svc,ingress
```

Espera a que `aquachile-api` y `aquachile-web` estén `Running` y `Ready`.

## 4. Verificar

```bash
curl https://aquachile.plop.blog/api/salud
# {"ok":true,"servicio":"aquachile-api"}

curl https://aquachile.plop.blog/api/salud/ready
# {"ok":true,"base":"ok"}
```

Verifica también el pod interno del asistente:

```bash
sudo kubectl -n aquachile rollout status deploy/aquachile-asistente
sudo kubectl -n aquachile port-forward svc/aquachile-asistente 8080:8080
curl http://localhost:8080/salud
curl http://localhost:8080/salud/ready
```

`/salud/ready` responde `503` si no hay ninguna API key de LLM configurada.


Si `/api/salud/ready` responde `503`, revisa los logs:

```bash
sudo kubectl -n aquachile logs deploy/aquachile-api --tail=100
```

## 5. Cloudflare Tunnel

El túnel `server-tunnel` se administra desde el dashboard. La ruta pública
debe ser:

- **Hostname:** `aquachile.plop.blog`
- **Service:** `http://localhost:80`

`localhost:80` funciona porque `cloudflared` corre con `hostNetwork` y el
servicio `svclb-traefik` expone Traefik en el puerto 80 del nodo. Si en el
futuro quitas `hostNetwork`, cambia el servicio a
`http://traefik.kube-system.svc.cluster.local:80` y agrega
`dnsPolicy: ClusterFirstWithHostNet` al Deployment de `cloudflared`.

El Ingress no define TLS: Cloudflare termina el TLS y el túnel entra por HTTP
al clúster.

## 5.1 IP de cliente y cuotas

`TRUST_PROXY` acepta IP/CIDR separados por coma, no un número de saltos.
Antes de desplegar, completar `k8s/backend/configmap.yaml` con las direcciones de los
proxies controlados que aparecen en la cadena real (Traefik y, cuando corresponda,
cloudflared). Obtenerlas del clúster; no copiar una subred de ejemplo ni confiar
en toda la red de pods. Una IP que puede ocupar otro workload no identifica por
sí sola un proxy: restringir también el acceso al backend desde esos proxies.

El valor vacío es conservador: ignora las cabeceras reenviadas y las cuotas se
comparten por IP de conexión, normalmente la de Traefik. La configuración anterior
`TRUST_PROXY=1` ya no es válida y debe migrarse junto con la imagen.

Los limitadores usan `req.ip` e ignoran `CF-Connecting-IP`. Configurar los proxies
para sanear `X-Forwarded-For`: Traefik debe aceptar cabeceras reenviadas únicamente
desde el origen real de cloudflared, nunca con `forwardedHeaders.insecure=true`.
Verificar que dos visitantes distintos conservan IP distintas y que un acceso
directo al origen no puede cambiar de cuota enviando cabeceras inventadas.
La configuración del túnel/Traefik es externa a este repositorio y debe validarse
en el clúster antes de habilitar esa confianza.

El manifiesto `k8s/backend/networkpolicy.yaml` permite conexiones al puerto 3000
solo desde los pods de Traefik en `kube-system`. Requiere que el CNI aplique
NetworkPolicy; no sustituye el firewall del nodo ni protege frente a procesos
con red del host. Antes de aplicar, comprobar sus etiquetas y las IP reales:

```bash
sudo kubectl -n kube-system get pods -l app.kubernetes.io/name=traefik -o wide
sudo kubectl -n aquachile get pods -l app=aquachile-api -o wide
sudo kubectl -n aquachile get configmap aquachile-config -o jsonpath='{.data.TRUST_PROXY}'
```

Si las etiquetas o el namespace de Traefik difieren, ajustar la politica antes
de aplicarla. Configurar `TRUST_PROXY` con las IP/CIDR verificados, aplicar
`kubectl apply -k k8s` y reiniciar `deploy/aquachile-api`. Las IP de pods pueden
cambiar: revisar la confianza tras reemplazar los proxies. No publicar con el
valor vacio esperando cuotas independientes por visitante. Desde dos conexiones
publicas distintas, comprobar cuotas independientes; desde un pod no autorizado,
comprobar que no se puede conectar al puerto 3000. No ejecutar esta prueba de
cuota contra usuarios activos.

Los contadores son locales al proceso: reiniciar los borra y cada réplica tiene
su propia cuota. El despliegue actual usa **2 réplicas de la API**, así que las
cuotas efectivas no son exactamente las nominales y no sobreviven reinicios.
Antes de escalar o si las cuotas deben ser durables, usar un store compartido
(Redis o gateway). No se garantiza una cuota diaria durable con memoria local.

## 5.2 Índices de búsqueda

La migración `supabase/migrations/20261102180000_indices_busqueda.sql` agrega
`pg_trgm` e índices GIN para búsquedas parciales de candidatos y cargos. La
migración `20261123200000_endurecer_rls_e_indices.sql` habilita RLS en las tablas
de S1 y agrega índices para duplicados de postulación, requisiciones propias,
cuota de correo y recordatorios. Aplicarlas mediante el flujo habitual de
migraciones de Supabase antes de medir rendimiento. Los tests unitarios verifican
consultas y límites, no el plan de ejecución en la base remota. Las APIs devuelven
arrays con `limit` (1–200, por defecto 200) y `offset` (por defecto 0); recorrer
páginas para obtener más filas. Esto incluye postulaciones; su bandeja muestra 50
filas por pagina.

## 6. Actualizar una versión

Si Flux esta instalado, Git es la fuente de verdad: no usar `set image` ni
editar ConfigMaps a mano como cambio permanente. Flux puede revertirlos. Los
comandos imperativos de esta seccion son para instalaciones sin Flux o una
intervencion coordinada con la reconciliacion.

Jenkins publica un tag numérico por build. Para fijar una versión manualmente
(solo sin Flux o con la automatización pausada):

```bash
sudo kubectl -n aquachile set image deployment/aquachile-api \
  api=10.20.0.8:30500/aquachile-api:<tag>
sudo kubectl -n aquachile rollout status deployment/aquachile-api
```

Para volver a la versión anterior, usa el tag anterior que conserva Zot.

## 6.1 Cuándo se despliega el asistente

- Un push a `main` dispara el webhook de GitHub y el job `aquachile-main` de
  Jenkins. Jenkins publica las tres imágenes en el registry local Zot.
- Con Flux instalado según `clusters/k3s/`, las políticas detectan tags numéricos
  nuevos y el ImageUpdateAutomation actualiza los manifiestos en `main`. La
  reconciliación aplica esos cambios al clúster.
- Zot conserva los 2 tags numéricos más recientes por imagen: la versión actual
  y la anterior.
- Publicar imágenes no demuestra que Flux esté instalado o funcionando. Comprobar
  su estado y los tags efectivos antes de hacer un despliegue manual.
- `imagePullPolicy: Always` no inicia por sí sola un rollout ni cambia un tag
  numérico fijado. Reiniciar el deployment conserva el tag que ya tenga.
- La API corre con **2 réplicas**. Correo y outbox usan bloqueo, pero las
  suscripciones Graph, transcripciones, informes IA y reconciliación pueden
  duplicarse; para producción conviene un worker con liderazgo único o una
  réplica dedicada a workers.

Comprobar primero en el servidor:

```bash
sudo kubectl -n flux-system get gitrepositories,kustomizations,imagepolicies,imageupdateautomations
sudo kubectl -n aquachile get deployments -o wide
```

La fuente Flux sigue `main`, no `mvp-fullstack`. Los cambios de ConfigMap y
NetworkPolicy de esta rama requieren incorporarse a la rama reconciliada, previa
revision de IPs y etiquetas. Al incorporarlos, Flux puede aplicarlos sin esperar
los builds de imagen; no fusionar la politica de red sin verificar esos datos.

Solo si la instalacion no usa Flux, aplicar los manifiestos revisados:

```bash
# Los Secret se crean aparte, una sola vez (ver paso 2).
sudo kubectl apply -k k8s
sudo kubectl -n aquachile rollout status deploy/aquachile-asistente
sudo kubectl -n aquachile rollout status deploy/aquachile-api
```

Si el servidor usa una copia plana de los manifiestos (por ejemplo
`~/apps/aquachile/asistente/`), aplica los archivos individualmente:

```bash
cd ~/apps/aquachile/asistente
sudo kubectl apply -f configmap.yaml
sudo kubectl apply -f deployment.yaml
sudo kubectl apply -f service.yaml
```

## 7. Base de datos y migraciones

El esquema vive en `supabase/migrations/` y los datos sintéticos de desarrollo
en `supabase/seed.local.sql` (solo local, nunca contra la base vinculada). Desde
tu equipo, con el CLI de Supabase:

```bash
set -a
source backend/.env
set +a

export SUPABASE_DB_PASSWORD="$DATABASE_PASSWORD"
npx supabase link --project-ref <project-ref>
npx supabase db push --linked --dry-run
npx supabase db push --linked
```

No ejecutes `supabase db reset` esperando afectar la base remota.

La versión actual incluye `20261202130000_reunion_asistencia.sql`. Para que el
worker cierre reuniones con el reporte de asistencia y para sincronizar al equipo
con SharePoint, la app registration necesita `OnlineMeetingArtifact.Read.All` y
`GroupMember.ReadWrite.All` como permisos de aplicación, con consentimiento de
administrador y la política de acceso de aplicaciones sobre el organizador.

## 8. Diagnóstico rápido

| Síntoma | Causa probable |
|---|---|
| `404 page not found` en `aquachile.plop.blog` | No hay Ingress o el host no coincide. Revisa `kubectl -n aquachile get ingress`. |
| `502` desde Cloudflare | `cloudflared` no conecta o Traefik no está disponible. Revisa `kubectl -n kube-system logs deploy/cloudflared`. |
| `Unauthorized: Invalid tunnel secret` | Token del túnel desactualizado. Refresca el token en Cloudflare y actualiza el Secret. |
| `ImagePullBackOff` | El registry local no es accesible desde el nodo. Ya no se usa `zot-auth` ni `ghcr-auth`. |
| `/api/salud/ready` en `503` | `DATABASE_URL` incorrecta, Supabase caído o certificado TLS. Revisa logs de la API. |
| Pod `CrashLoopBackOff` | Revisa `kubectl -n aquachile logs deploy/aquachile-api`. |

## 9. Seguridad

- La autenticación usa correo + contraseña (scrypt) y token firmado; `x-usuario-id` solo en desarrollo/tests.
  La API es accesible públicamente por diseño. Para cerrarla sin tocar código,
  usa **Cloudflare Access (Zero Trust)** delante de `aquachile.plop.blog`.
- Los límites de login y asistente son locales a cada pod. Con 2 réplicas no
  son consistentes; para una sesión con muchas personas, ajustar los límites o
  usar un store compartido.
- No subas `backend/.env`, `frontend/.env` ni secretos de Kubernetes al repo.
- Rota la contraseña de Supabase y las claves que se hayan compartido fuera del
  gestor de secretos.
- El token de Cloudflare Tunnel también es un secreto: si se expone, usa
  **Refresh token** y actualiza el Secret.

## 10. Disponibilidad

- La API corre con 2 réplicas, `topologySpreadConstraints` y `minAvailable: 1`
  en su `PodDisruptionBudget`, para sobrevivir a drenajes de nodo.
- `startupProbe` da hasta 150 s a la API y al asistente para arrancar sin
  reinicios prematuros.
- Los workers de M365, Planner, SharePoint y correo siguen dentro del proceso
  de la API; con más de 2 réplicas hace falta un liderazgo o un pod dedicado.
