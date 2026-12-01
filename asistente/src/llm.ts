// Cliente LLM con cadena de fallback. La cadena se configura como
// "proveedor:modelo,proveedor:modelo". Los modelos OpenRouter consecutivos se
// agrupan en una sola petición con `models`, para que OpenRouter haga el
// failover nativo. Nunca se registran claves ni mensajes.
import { randomUUID } from 'node:crypto';
import { config } from './config.js';
import type { MensajeLlm } from './prompt.js';

interface Modelo {
  proveedor: string;
  modelo: string;
}

interface Intento {
  proveedor: string;
  modelos: string[];
}

export interface OpcionesLlm {
  fetchImpl?: typeof fetch;
  cadena?: string;
  claves?: { groq?: string; openrouter?: string; opencode?: string };
  timeoutMs?: number;
  maxTokens?: number;
  // Sesión estable por conversación para el enrutamiento de OpenCode Go.
  sesion?: string;
}

export interface RespuestaLLm {
  texto: string;
  modelo: string;
}

export class ErrorLlm extends Error {
  constructor(public readonly detalles: string[]) {
    super('Ningún proveedor de LLM respondió');
  }
}

function parsearCadena(cadena: string): Modelo[] {
  return cadena
    .split(',')
    .map((parte) => parte.trim())
    .filter(Boolean)
    .map((parte) => {
      const separador = parte.indexOf(':');
      if (separador < 0) return { proveedor: 'openrouter', modelo: parte };
      return { proveedor: parte.slice(0, separador).trim(), modelo: parte.slice(separador + 1).trim() };
    })
    .filter((m) => m.modelo.length > 0);
}

// Agrupa modelos OpenRouter consecutivos: se envían como `model` + `models`
// para que el failover ocurra dentro de OpenRouter, sin round-trips extra.
function agruparIntentos(cadena: string): Intento[] {
  const intentos: Intento[] = [];
  for (const { proveedor, modelo } of parsearCadena(cadena)) {
    const ultimo = intentos[intentos.length - 1];
    if (proveedor === 'openrouter' && ultimo?.proveedor === 'openrouter') {
      ultimo.modelos.push(modelo);
    } else {
      intentos.push({ proveedor, modelos: [modelo] });
    }
  }
  return intentos;
}

function proveedorConfig(proveedor: string, opciones: OpcionesLlm) {
  const claves = opciones.claves ?? {
    groq: config.groqApiKey,
    openrouter: config.openrouterApiKey,
    opencode: config.opencodeApiKey,
  };

  if (proveedor === 'groq') {
    return {
      baseUrl: config.groqBaseUrl,
      clave: claves.groq ?? '',
      headers: {} as Record<string, string>,
    };
  }

  if (proveedor === 'openrouter') {
    return {
      baseUrl: config.openrouterBaseUrl,
      clave: claves.openrouter ?? '',
      headers: {
        'HTTP-Referer': config.openrouterSiteUrl,
        'X-OpenRouter-Title': config.openrouterAppName,
      },
    };
  }

  // OpenCode Go: compatible con OpenAI, pero exige una sesión para enrutar.
  if (proveedor === 'opencode') {
    return {
      baseUrl: config.opencodeBaseUrl,
      clave: claves.opencode ?? '',
      headers: {} as Record<string, string>,
    };
  }

  return null;
}

export async function generar(mensajes: MensajeLlm[], opciones: OpcionesLlm = {}): Promise<RespuestaLLm> {
  const fetchImpl = opciones.fetchImpl ?? fetch;
  const intentos = agruparIntentos(opciones.cadena ?? config.llmCadena);
  const timeoutMs = opciones.timeoutMs ?? config.timeoutMs;
  const maxTokens = opciones.maxTokens ?? config.maxTokens;
  const detalles: string[] = [];
  const inicio = Date.now();

  for (const intento of intentos) {
    const restante = timeoutMs - (Date.now() - inicio);
    if (restante <= 0) {
      detalles.push('tiempo agotado antes del siguiente proveedor');
      break;
    }
    const { proveedor, modelos } = intento;
    const cfg = proveedorConfig(proveedor, opciones);
    if (!cfg) {
      detalles.push(`${proveedor}: proveedor desconocido`);
      continue;
    }
    if (!cfg.clave) {
      detalles.push(`${proveedor}: sin API key`);
      continue;
    }

    const controlador = new AbortController();
    // El timeout es un presupuesto total del turno, no uno por proveedor: así
    // la cadena no duplica el tiempo de espera y el backend no aborta antes.
    const temporizador = setTimeout(() => controlador.abort(), Math.max(1, restante));

    try {
      const cuerpoPeticion: Record<string, unknown> = {
        messages: mensajes,
        temperature: 0.35,
        max_tokens: maxTokens,
        stream: false,
      };

      if (proveedor === 'openrouter') {
        cuerpoPeticion.model = modelos[0];
        if (modelos.length > 1) cuerpoPeticion.models = modelos.slice(1);
        // Salmi es conversacional: no queremos thinking tokens ni latencia extra.
        cuerpoPeticion.reasoning = { enabled: false };
        cuerpoPeticion.provider = {
          sort: 'throughput',
          allow_fallbacks: true,
          data_collection: 'deny',
          zdr: true,
        };
      } else {
        cuerpoPeticion.model = modelos[0];
      }

      const res = await fetchImpl(`${cfg.baseUrl}/chat/completions`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${cfg.clave}`,
          ...(proveedor === 'opencode'
            ? {
                'x-opencode-session': opciones.sesion?.trim() || randomUUID(),
                'User-Agent': 'aquachile-salmi/0.1',
              }
            : {}),
          ...cfg.headers,
        },
        body: JSON.stringify(cuerpoPeticion),
        signal: controlador.signal,
      });

      const cuerpo = (await res.json().catch(() => null)) as
        | {
            error?: { message?: string };
            model?: string;
            choices?: Array<{ message?: { content?: string }; finish_reason?: string }>;
          }
        | null;

      if (!res.ok) {
        detalles.push(`${proveedor}/${modelos.join('|')}: HTTP ${res.status}`);
        continue;
      }
      if (cuerpo?.error) {
        detalles.push(`${proveedor}/${modelos.join('|')}: ${cuerpo.error.message ?? 'error upstream'}`);
        continue;
      }

      const contenido = cuerpo?.choices?.[0]?.message?.content;
      const texto = typeof contenido === 'string' ? contenido.trim() : '';
      if (!texto) {
        detalles.push(`${proveedor}/${modelos.join('|')}: respuesta vacía`);
        continue;
      }
      const motivoCorte = cuerpo?.choices?.[0]?.finish_reason;
      if (motivoCorte === 'length' || motivoCorte === 'content_filter') {
        detalles.push(`${proveedor}/${modelos.join('|')}: finish_reason ${motivoCorte}`);
        continue;
      }

      const modeloRespuesta =
        typeof cuerpo?.model === 'string' && cuerpo.model.trim()
          ? cuerpo.model.trim()
          : `${proveedor}:${modelos[0]}`;

      return { texto, modelo: modeloRespuesta };
    } catch (error) {
      const motivo = error instanceof Error ? error.message : 'error desconocido';
      detalles.push(`${proveedor}/${modelos.join('|')}: ${motivo}`);
    } finally {
      clearTimeout(temporizador);
    }
  }

  throw new ErrorLlm(detalles);
}
