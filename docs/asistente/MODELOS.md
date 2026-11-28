# Modelos y fallback

## Decisión vigente (2026-11-27)

Principal: **OpenCode Go · `deepseek-v4.1-flash`** (DeepSeek V4.1 Flash 1017).

- API compatible con OpenAI: `https://opencode.ai/inference/go/openai/v1`.
- Requiere una API key `oc_sk_...`.
- Cada conversación envía `x-opencode-session` para el enrutamiento estable.
- Es la base del modo agente del dashboard.

Respaldo: **OpenRouter**.

```env
LLM_CADENA=opencode:deepseek-v4.1-flash,openrouter:openai/gpt-4o-mini,openrouter:google/gemma-4-26b-a4b-it:free
OPENCODE_BASE_URL=https://opencode.ai/inference/go/openai/v1
OPENCODE_API_KEY=oc_sk_...
LLM_TIMEOUT_MS=55000
LLM_MAX_TOKENS=4000
```

Si `OPENCODE_API_KEY` falta, el pod usa el siguiente proveedor de la cadena. Los modelos OpenRouter consecutivos se envían en una sola petición con `model` + `models` para que OpenRouter haga el failover nativo.

## Cadena y failover

```json
{
  "model": "openai/gpt-4o-mini",
  "models": ["google/gemma-4-26b-a4b-it:free"],
  "reasoning": { "enabled": false },
  "provider": { "sort": "throughput", "allow_fallbacks": true }
}
```

- OpenRouter hace failover si el modelo falla, está rate-limited o devuelve una respuesta inválida.
- `provider.allow_fallbacks` mantiene el failover entre proveedores del mismo modelo.
- `sort: throughput` prioriza velocidad.
- `reasoning: false` evita tokens de pensamiento y latencia extra.
- Si toda la cadena falla, el backend responde 503 y el widget muestra un fallback determinístico.

La prueba de carga del 2026-11-27 repartió 100 mensajes simples entre DeepSeek y GPT-4o-mini sin errores. El proveedor LLM es el límite compartido cuando aumenta la concurrencia.

## Límites y costo

- OpenRouter free: 20 RPM y 50 requests/día; sirve como respaldo, no como dependencia principal.
- OpenCode Go: límite según el plan contratado.
- El costo es variable: OpenCode Go + eventuales llamadas pagadas de OpenRouter. No asumir costo cero en producción.
- El contador de cuota free es global de la cuenta OpenRouter; cambiar de modelo no recupera cuota.

## Reglas operativas

- No hardcodear un solo modelo: el roster de respaldo cambia.
- `max_tokens` se ajusta con `LLM_MAX_TOKENS`; producción usa 4000 para que el informe VTT completo no se corte.
- `temperature` 0.35.
- `reasoning.enabled = false` en OpenRouter.
- Ante 429, respuesta vacía, error dentro de 200 o timeout: fallback nativo y luego siguiente proveedor.
- Revisar el roster y las cuotas mensualmente.
- Los modelos gratuitos no son aptos para datos personales reales. El entorno actual usa datos sintéticos.

## Histórico

La primera versión usó solo modelos free de OpenRouter (`gemma`, `dots`, `xingchen`). Se reemplazó por OpenCode Go como principal y OpenRouter como respaldo porque los modelos free tienen cuotas bajas y disponibilidad variable.
