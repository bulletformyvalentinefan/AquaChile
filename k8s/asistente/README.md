# Salmi — pod interno del asistente

Servicio **interno** (ClusterIP) que recibe contexto ya autorizado desde
`aquachile-api`, sanitiza el perfil y llama a Groq/OpenRouter con fallback.
No tiene acceso a PostgreSQL ni está expuesto por Ingress.

```
Navegador → /api/asistente/* → aquachile-api → aquachile-asistente:8080 → Groq / OpenRouter
```

## Archivos

| Archivo | Uso |
|---|---|
| `configmap.yaml` | Variables no sensibles: modelos, timeouts, flags de sanitización |
| `deployment.yaml` | Deployment del pod, probes, seguridad y límites |
| `service.yaml` | Service ClusterIP en el puerto 8080 |
| `secret.example.yaml` | Ejemplo de secretos; no aplicar con valores de relleno |

## Secretos

Crear los secretos reales (no aplicar `secret.example.yaml`):

```bash
kubectl -n aquachile create secret generic aquachile-asistente-secrets \
  --from-literal=GROQ_API_KEY='gsk_...' \
  --from-literal=OPENROUTER_API_KEY='sk-or-v1-...'

kubectl -n aquachile create secret generic aquachile-asistente-token \
  --from-literal=ASISTENTE_INTERNAL_TOKEN="$(openssl rand -hex 32)"
```

El backend `aquachile-api` también referencia `aquachile-asistente-token` para
poder autenticarse contra el pod. No se le pasan las claves de LLM.

## Aplicar

```bash
kubectl apply -k k8s
kubectl -n aquachile rollout status deploy/aquachile-asistente
kubectl -n aquachile get pods,svc | grep asistente
```

## Verificar

```bash
kubectl -n aquachile port-forward svc/aquachile-asistente 8080:8080

# Liveness
curl -s http://localhost:8080/salud

# Readiness: 503 si faltan claves de LLM
curl -s http://localhost:8080/salud/ready
```

Prueba interna con token:

```bash
TOKEN="$(kubectl -n aquachile get secret aquachile-asistente-token -o jsonpath='{.data.ASISTENTE_INTERNAL_TOKEN}' | base64 -d)"

curl -s http://localhost:8080/chat \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"modo":"publico","mensaje":"¿Cómo postulo?"}'
```

## Variables principales

| Variable | Valor por defecto | Uso |
|---|---|---|
| `LLM_CADENA` | `groq:openai/gpt-oss-20b,openrouter:openrouter/free,...` | Orden de intento |
| `GROQ_API_KEY` | — | Secreto |
| `OPENROUTER_API_KEY` | — | Secreto |
| `ASISTENTE_INTERNAL_TOKEN` | — | Secreto compartido con el backend |
| `ASISTENTE_MODO` | `demo` | `demo` o `prod` |
| `DEMO_SOLO_SINTETICO` | `true` | Solo datos ficticios |
| `PII_MASK` | `true` | Sanitización antes del LLM |
| `MAX_CV_CHARS` | `8000` | Recorte del CV |
| `MAX_HISTORIAL_TURNOS` | `6` | Memoria corta |

## Reglas de seguridad

- No exponer este Service por Ingress.
- No inyectar `DATABASE_URL`, `SUPABASE_*` ni tokens de Microsoft Graph.
- En demo solo datos ficticios (`Lucas Prueba` es sintético).
- Para datos reales se requiere proveedor con ZDR/contrato y aprobación de
  AquaChile; los tiers gratuitos no son aptos para PII real.
- El pod no ejecuta herramientas ni acciones: solo devuelve texto.
- El sanitizador descarta RUT, correos, teléfonos, direcciones, secciones
  personales y líneas con instrucciones.
- `PII_MASK` debe permanecer en `true`; el sanitizador no se desactiva desde
  la aplicación. Los flags de perfil permiten ajustar secciones, no saltarse
  la protección.
- `PERFIL_BLOQUEAR_IDENTIFICADORES` y `PROMPT_INJECTION_GUARD` deben permanecer
  en `true` en demo y producción.
