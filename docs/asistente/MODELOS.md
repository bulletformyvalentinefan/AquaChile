# Modelos y fallback

## Decisión vigente (2026-11-23)

Principal: **OpenCode Go · `deepseek-v4.1-flash`** (DeepSeek V4.1 Flash 1017).

- API compatible con OpenAI: `https://opencode.ai/inference/go/openai/v1`.
- Requiere `OpenCode Go` y una API key `oc_sk_...`.
- Cada conversación envía `x-opencode-session` para el enrutamiento estable.
- Soporta herramientas, razonamiento y salida estructurada; es la base para el
  modo agente del dashboard.
- El respaldo sigue siendo la cadena de OpenRouter.

```env
LLM_CADENA=opencode:deepseek-v4.1-flash,openrouter:openai/gpt-4o-mini,openrouter:google/gemma-4-26b-a4b-it:free
OPENCODE_BASE_URL=https://opencode.ai/inference/go/openai/v1
OPENCODE_API_KEY=oc_sk_...
LLM_TIMEOUT_MS=55000
LLM_MAX_TOKENS=4000
```

Si `OPENCODE_API_KEY` falta, el pod usa el siguiente proveedor de la cadena.

## Histórico: modelo free de OpenRouter

Principal anterior: **`google/gemma-4-26b-a4b-it:free`**

- Instruction-tuned, conversacional, no especializado en código.
- 262.144 tokens de contexto, 32.768 de salida.
- Razonamiento **apagado por defecto** (`default_enabled: false`).
- 25,2B totales / 3,8B activos.
- Uptime 100% y disponibilidad 99,13% en la ventana de 3 días de OpenRouter.
- Usado masivamente por apps de chat/roleplay (Janitor AI, Chub AI).

## Cadena

```env
LLM_CADENA=openrouter:google/gemma-4-26b-a4b-it:free,openrouter:dots-studio/dots-3-note-preview:free,openrouter:xingchen-agi/xing4.0-29b-a4b:free
```

Los modelos OpenRouter consecutivos se envían en una sola petición:

```json
{
  "model": "google/gemma-4-26b-a4b-it:free",
  "models": [
    "dots-studio/dots-3-note-preview:free",
    "xingchen-agi/xing4.0-29b-a4b:free"
  ],
  "reasoning": { "enabled": false },
  "provider": { "sort": "throughput", "allow_fallbacks": true }
}
```

Ventajas:

- OpenRouter hace failover de modelo si el principal falla, está rate-limited o
  devuelve moderación/contexto inválido.
- `provider.allow_fallbacks` mantiene el failover entre proveedores del mismo
  modelo.
- `sort: throughput` prioriza velocidad de escritura.
- `reasoning: false` evita tokens de pensamiento y latencia extra.

Si toda la cadena OpenRouter falla, el backend responde 503 y el widget muestra
un fallback determinístico.

## Límites free (oct-2026)

| Concepto | Límite |
|---|---|
| OpenRouter free | 20 RPM, 50 requests/día |
| OpenRouter free + $10 una vez | 20 RPM, 1.000 requests/día |
| Contexto de Gemma free | 262K tokens |
| Salida máxima | 32K tokens |

Con 10 mensajes por conversación:

- 50/día ≈ 5 conversaciones/día.
- 1.000/día ≈ 100 conversaciones/día.

## Prácticas observadas en la comunidad

- En Reddit se repite que los free de OpenRouter son inestables y que hay que
  rotar modelos según disponibilidad, no confiar en uno solo.
- La recomendación práctica es usar el array `models` para failover y dejar
  `provider.allow_fallbacks` activo.
- Para asistentes de chat conviene apagar reasoning y limitar `max_tokens`.
- Los modelos free no deben usarse con PII real ni como dependencia de
  producción.

## Reglas operativas

- No hardcodear un solo modelo: el roster free rota.
- No usar modelos de coding ni reasoning obligatorio (Cohere North, Poolside,
  Flint, LFM 2.6B, Nemotron Nano).
- `max_tokens` se ajusta con `LLM_MAX_TOKENS`; producción usa 4000 para que el informe VTT completa (síntesis, competencias y 7 respuestas) no se corte.
- `temperature` 0.35.
- `reasoning.enabled = false` en OpenRouter.
- Si hay 429, respuesta vacía, error dentro de 200 o timeout: fallback nativo y
  luego siguiente grupo de proveedor.
- Revisar el roster free mensualmente.
- Los modelos free no son aptos para PII real; usar solo datos ficticios.
- Si el volumen crece, comprar $10 una vez o usar un proveedor pagado barato.

## Pendiente: cuota y ciclo de vida visible

OpenRouter expone la cuota free exacta en `GET /api/v1/key`:

```json
"free_model_daily_requests": {
  "used": 1,
  "limit": 50,
  "remaining": 49
}
```

Ese contador es **global de la cuenta**, no por modelo. Para mostrarlo falta:

1. Endpoint interno `GET /uso` en `aquachile-asistente`.
2. Proxy `GET /api/asistente/uso` y `/api/asistente/publico/uso`.
3. Indicador en el widget: `49/50`, reinicio UTC y aviso de cuota agotada.
4. Estado por modelo (`activo`, `standby`, `error`, `agotado`) si se cambia
   el fallback nativo por intentos secuenciales.

Limitación: cuando la cuota diaria free llega a 0, **todos** los modelos free
dejan de responder. Cambiar de modelo no recupera cuota. Para continuar se
necesita comprar créditos, un modelo pagado o un proveedor distinto.

## Costo

- Demo: USD 0 dentro de los límites.
- Producción: centavos por 1.000 consultas con un modelo pagado barato.
- Infraestructura: el pod corre en el k3s actual.
