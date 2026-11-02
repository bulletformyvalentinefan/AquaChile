# Flux — clúster k3s

Bootstrap de Flux v2.10.0 sobre la rama `main`, ruta `./clusters/k3s`.

```
flux-system/gotk-sync.yaml           GitRepository flux-system (rama main, SSH)
                                     + Kustomization del bootstrap (path ./clusters/k3s)
aquachile-kustomization.yaml         reconcilia ./k8s en el namespace aquachile
aquachile-image-automation.yaml      escanea GHCR y reescribe tags en ./k8s
```

## Actualización automática de imágenes

El ciclo es: push a `main` → CI publica `:<sha>`, `:<run_number>` y `:latest`
→ `ImageRepository` escanea GHCR → `ImagePolicy` elige el `run_number` más alto
→ `ImageUpdateAutomation` reescribe el `image:` marcado en `k8s/*/deployment.yaml`
y hace commit → Flux aplica el Deployment nuevo.

### Requisitos en el VPS (una sola vez)

1. **Controladores de imágenes.** El bootstrap no los instala; sin ellos los CRDs
   `ImageRepository`, `ImagePolicy` e `ImageUpdateAutomation` no existen:

   ```bash
   flux install \
     --components-extra=image-reflector-controller,image-automation-controller \
     --export > clusters/k3s/flux-system/gotk-components.yaml
   # commitear el archivo regenerado
   ```

   Debe aparecer en la cabecera del archivo:
   `# Components: ... ,image-reflector-controller,image-automation-controller`

2. **Credenciales de GHCR en `flux-system`.** Los paquetes son privados, así que
   el `ImageRepository` necesita un pull secret en su propio namespace:

   ```bash
   kubectl -n flux-system create secret docker-registry ghcr-auth \
     --docker-server=ghcr.io \
     --docker-username=<usuario> \
     --docker-password=<PAT con read:packages>
   ```

3. **Deploy key con escritura.** `ImageUpdateAutomation` hace `git push` con la
   deploy key del `GitRepository flux-system`. Si el bootstrap se hizo sin
   `--read-write-key`, la key es de solo lectura y el commit de Flux falla con
   `403` / `Permission denied (publickey)`. Habilítala en
   GitHub → Settings → Deploy keys, o rehaz el bootstrap con `--read-write-key`.

### Verificar

```bash
flux get image repositories
flux get image policies
flux get image update automations
flux get kustomizations
```

Si `ImagePolicy` no muestra un tag, revisa que el CI haya publicado un tag
numérico (`gh api /user/packages/container/aquachile-api/versions`).

### Fijar una versión a mano

El bloque `images:` de `k8s/kustomization.yaml` se eliminó a propósito: si
estuviera, sobreescribiría el tag que escribe Flux. Para fijar un tag puntual,
edita el `image:` del deployment (respeta el marcador `# {"$imagepolicy": ...}`).
