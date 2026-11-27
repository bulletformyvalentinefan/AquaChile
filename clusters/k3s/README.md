# Flux — clúster k3s

Bootstrap de Flux v2.10.0 sobre la rama `main`, ruta `./clusters/k3s`.

```
flux-system/gotk-sync.yaml           GitRepository flux-system (rama main, SSH)
                                     + Kustomization del bootstrap (path ./clusters/k3s)
aquachile-kustomization.yaml         reconcilia ./k8s en el namespace aquachile
aquachile-image-automation.yaml      escanea el registry Zot y reescribe tags en ./k8s
infra-kustomization.yaml             reconcilia ./infra (Zot y Jenkins)
```

## Actualización automática de imágenes

El ciclo es: push a `main` → webhook de GitHub → Jenkins ejecuta tests y build
arm64 nativo → Kaniko publica un tag numérico en Zot → `ImageRepository` escanea
el registry → `ImagePolicy` elige el tag numérico más alto → `ImageUpdateAutomation`
reescribe el `image:` marcado en `k8s/*/deployment.yaml` y hace commit → Flux
aplica el Deployment nuevo.

Zot conserva solo los **2 tags numéricos más recientes** por imagen: la versión
actual y la anterior. No se publica `latest`.

## Requisitos en el VPS

1. **Registry Zot.** Namespace `registry`, servicio `10.20.0.8:30500`, PVC de
   20 Gi. El detalle y los secretos están en [`infra/README.md`](../../infra/README.md).

2. **k3s debe aceptar HTTP hacia el registry.** El archivo
   `/etc/rancher/k3s/registries.yaml` debe contener:

   ```yaml
   mirrors:
     "10.20.0.8:30500":
       endpoint:
         - "http://10.20.0.8:30500"
   ```

   Después: `sudo systemctl restart k3s`.

3. **Credenciales del registry en Flux.** El `ImageRepository` usa el Secret
   `zot-auth` en `flux-system`. También existe `zot-auth` en `aquachile` para
   que los pods puedan descargar las imágenes.

4. **Jenkins.** Namespace `jenkins`, con deploy key de lectura y secreto del
   webhook. Ver [`infra/README.md`](../../infra/README.md).

### Verificar

```bash
flux get image repositories
flux get image policies
flux get image update automations
flux get kustomizations
kubectl -n jenkins get pods
kubectl -n registry get pods
```

Si `ImagePolicy` no muestra un tag, revisa que Jenkins haya publicado un tag
numérico y que Zot sea accesible desde `flux-system`.

## Rollback

Zot mantiene la versión anterior. Para volver atrás:

1. Borra el tag malo del registry, o pausa la automatización de imágenes de Flux.
2. Fija el tag anterior en el deployment.
3. Reconciliar Flux o reiniciar el deployment.

## Fijar una versión a mano

El bloque `images:` de `k8s/kustomization.yaml` se eliminó a propósito: si
estuviera, sobreescribiría el tag que escribe Flux. Para fijar un tag puntual,
edita el `image:` del deployment (respeta el marcador `# {"$imagepolicy": ...}`).
