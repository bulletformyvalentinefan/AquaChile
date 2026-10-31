# Modelos y fallback

## Cadena inicial

```
groq:openai/gpt-oss-20b
  → openrouter:openrouter/free
  → openrouter:nvidia/nemotron-3-nano-omni-30b-a3b-reasoning:free
```

Configurable en `LLM_CADENA` (`k8s/asistente/configmap.yaml`).

## Límites free (verificados oct-2026)

| Proveedor | Límite free | Nota |
|---|---|---|
| Groq | ~30 RPM, 1.000 req/día, 8K tokens/min | Principal para volumen |
| OpenRouter `:free` | 20 RPM, 50 req/día; 1.000/día con $10 histórico | El roster rota |
| OpenRouter `openrouter/free` | Selecciona un free disponible | Buen fallback |

## Reglas

- No hardcodear un solo modelo.
- No usar modelos 70B o reasoning grandes para este FAQ.
- `max_tokens` 350–400.
- `temperature` 0.35.
- Si hay 429, respuesta vacía, error dentro de 200 o timeout: siguiente modelo.
- Si todos fallan: 503 y mensaje de reintento.
- Revisar el roster free mensualmente.
- Los modelos free pueden cambiar de términos; no usarlos con PII real.

## Costo

- Demo: USD 0 dentro de los límites.
- Producción: un modelo pagado barato cuesta centavos por 1.000 consultas.
- No hay costo de infraestructura extra: el pod corre en el k3s actual.
