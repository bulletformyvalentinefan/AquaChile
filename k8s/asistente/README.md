# Salmi — pod interno del asistente

Servicio **interno** (ClusterIP) que recibe contexto ya autorizado desde
`aquachile-api`, sanitiza el perfil y llama al LLM con fallback. El principal
es OpenCode Go (`deepseek-v4.1-flash`) y OpenRouter queda como respaldo con
failover nativo (`model` + `models`).
No tiene acceso a PostgreSQL ni está expuesto por Ingress.

```
Navegador → /api/asistente/* → aquachile-api → aquachile-asistente:8080 → OpenCode Go / OpenRouter
```

## Archivos

| Archivo | Uso |
|---|---|
| `configmap.yaml` | Variables no sensibles: modelos, timeouts, flags de sanitización |
| `deployment.yaml` | Deployment del pod, probes, seguridad y límites |
| `service.yaml` | Service ClusterIP en el puerto 8080 |
| `networkpolicy.yaml` | Solo `aquachile-api` puede entrar al puerto 8080 |
| `secret.example.yaml` | Ejemplo de secretos; no aplicar con valores de relleno |

## Secretos

Crear un solo secreto con las claves del pod (no aplicar `secret.example.yaml`):

```bash
kubectl -n aquachile create secret generic aquachile-asistente-secrets \
  --from-literal=OPENCODE_API_KEY='oc_sk_...' \
  --from-literal=OPENROUTER_API_KEY='sk-or-v1-...' \
  --from-literal=ASISTENTE_INTERNAL_TOKEN="$(openssl rand -hex 32)"
```

`OPENROUTER_API_KEY` es opcional si la cadena solo usa OpenCode Go. El backend
`aquachile-api` toma únicamente `ASISTENTE_INTERNAL_TOKEN` de ese secreto. Las
API keys de los proveedores quedan exclusivamente en el pod del asistente.

## Aplicar

Desde la raíz del repo:

```bash
kubectl apply -k k8s
kubectl -n aquachile rollout status deploy/aquachile-asistente
kubectl -n aquachile get pods,svc | grep asistente
```

Si tu servidor usa una copia plana de los manifiestos, aplica los archivos de
esta carpeta individualmente:

```bash
cd asistente
kubectl apply -f configmap.yaml
kubectl apply -f deployment.yaml
kubectl apply -f service.yaml
kubectl apply -f networkpolicy.yaml
```

## Cuándo se despliega

- Un push a `main` dispara Jenkins; el pipeline publica la imagen en el registry
  local Zot y Flux actualiza el manifiesto con el tag numérico.
- Con Flux instalado, `ImagePolicy` detecta el tag nuevo,
  `ImageUpdateAutomation` actualiza el manifiesto en `main` y Flux reconcilia el
  Deployment. Sin Flux, hay que aplicar los manifiestos y reiniciar.
- El Deployment fija un tag numérico e `imagePullPolicy: Always`; un
  `rollout restart` descarga la última versión de ese tag, no cambia de versión.

```bash
kubectl -n aquachile rollout restart deploy/aquachile-asistente
kubectl -n aquachile rollout status deploy/aquachile-asistente
```

## Verificar

```bash
kubectl -n aquachile port-forward svc/aquachile-asistente 8080:8080

# Liveness
curl -s http://localhost:8080/salud

# Readiness: 503 si no hay ninguna API key de LLM configurada
curl -s http://localhost:8080/salud/ready
```

Prueba interna con token:

```bash
TOKEN="$(kubectl -n aquachile get secret aquachile-asistente-secrets -o jsonpath='{.data.ASISTENTE_INTERNAL_TOKEN}' | base64 -d)"

curl -s http://localhost:8080/chat \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"modo":"publico","mensaje":"¿Cómo postulo?"}'
```

## Variables principales

| Variable | Valor por defecto | Uso |
|---|---|---|
| `LLM_CADENA` | `opencode:deepseek-v4.1-flash,openrouter:openai/gpt-4o-mini,...` | Principal + respaldos; los OpenRouter consecutivos se agrupan |
| `OPENCODE_API_KEY` | — | Secreto de OpenCode Go |
| `OPENROUTER_API_KEY` | — | Secreto opcional de respaldo |
| `ASISTENTE_INTERNAL_TOKEN` | — | Secreto compartido con el backend |
| `MAX_CV_CHARS` | `8000` | Recorte del CV |
| `MAX_HISTORIAL_TURNOS` | `6` | Memoria corta |

## Reglas de seguridad

- No exponer este Service por Ingress.
- No commitear `secret.yaml`; usar `secret.example.yaml` como plantilla.
- No inyectar `DATABASE_URL`, `SUPABASE_*` ni tokens de Microsoft Graph.
- El entorno actual usa datos sintéticos (`Lucas Prueba` es sintético).
- Para datos reales se requiere proveedor con ZDR/contrato y aprobación de
  AquaChile; los tiers gratuitos no son aptos para PII real.
- El pod no ejecuta herramientas ni acciones: solo devuelve texto o un plan
  JSON que el backend valida, confirma y ejecuta.
- El sanitizador descarta RUT, correos, teléfonos, direcciones, secciones
  personales y líneas con instrucciones.
- La sanitización está siempre activa y `/salud` lo informa como
  `sanitizacion: "siempre_activa"`. No existe un detector de datos sintéticos:
  usar datos sintéticos en el entorno actual es una responsabilidad operativa.
- Se retiraron `ASISTENTE_MODO`, `DEMO_SOLO_SINTETICO`, `PII_MASK` y `LOG_NIVEL`
  porque no modificaban el comportamiento. Eliminarlos también de configuraciones externas.
- `PERFIL_BLOQUEAR_IDENTIFICADORES` y `PROMPT_INJECTION_GUARD` deben permanecer
  en `true` en todos los entornos.

## Capacidad y límites

La carga del 2026-11-27 probó 100 mensajes simples simultáneos y 40 conversaciones
de agente con herramientas; el pod respondió sin errores, con fallback a
OpenRouter cuando el proveedor principal estuvo bajo presión. El límite efectivo
para una persona lo aplica la API (20/min y 200/día por usuario); el pod no
gestiona cuotas propias. Si se escala a más réplicas, el proveedor LLM sigue
siendo el límite compartido.
