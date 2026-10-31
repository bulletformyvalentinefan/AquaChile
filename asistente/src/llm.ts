// Cliente LLM con cadena de fallback. La cadena se configura como
// "proveedor:modelo,proveedor:modelo". Nunca se registran claves ni mensajes.
import { config } from './config.js';
import type { MensajeLlm } from './prompt.js';

interface Modelo {
  proveedor: string;
  modelo: string;
}

export interface OpcionesLlm {
  fetchImpl?: typeof fetch;
  cadena?: string;
  claves?: { groq?: string; openrouter?: string };
  timeoutMs?: number;
  maxTokens?: number;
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

function proveedorConfig(proveedor: string, opciones: OpcionesLlm) {
  const claves = opciones.claves ?? {
    groq: config.groqApiKey,
    openrouter: config.openrouterApiKey,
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
        'X-Title': config.openrouterAppName,
      },
    };
  }

  return null;
}

export async function generar(mensajes: MensajeLlm[], opciones: OpcionesLlm = {}): Promise<RespuestaLLm> {
  const fetchImpl = opciones.fetchImpl ?? fetch;
  const modelos = parsearCadena(opciones.cadena ?? config.llmCadena);
  const timeoutMs = opciones.timeoutMs ?? config.timeoutMs;
  const maxTokens = opciones.maxTokens ?? config.maxTokens;
  const detalles: string[] = [];

  for (const { proveedor, modelo } of modelos) {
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
    const temporizador = setTimeout(() => controlador.abort(), timeoutMs);

    try {
      const res = await fetchImpl(`${cfg.baseUrl}/chat/completions`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${cfg.clave}`,
          ...cfg.headers,
        },
        body: JSON.stringify({
          model: modelo,
          messages: mensajes,
          temperature: 0.35,
          max_tokens: maxTokens,
          stream: false,
        }),
        signal: controlador.signal,
      });

      const cuerpo = (await res.json().catch(() => null)) as
        | {
            error?: { message?: string };
            choices?: Array<{ message?: { content?: string } }>;
          }
        | null;

      if (!res.ok) {
        detalles.push(`${proveedor}/${modelo}: HTTP ${res.status}`);
        continue;
      }
      if (cuerpo?.error) {
        detalles.push(`${proveedor}/${modelo}: ${cuerpo.error.message ?? 'error upstream'}`);
        continue;
      }

      const contenido = cuerpo?.choices?.[0]?.message?.content;
      const texto = typeof contenido === 'string' ? contenido.trim() : '';
      if (!texto) {
        detalles.push(`${proveedor}/${modelo}: respuesta vacía`);
        continue;
      }

      return { texto, modelo: `${proveedor}:${modelo}` };
    } catch (error) {
      const motivo = error instanceof Error ? error.message : 'error desconocido';
      detalles.push(`${proveedor}/${modelo}: ${motivo}`);
    } finally {
      clearTimeout(temporizador);
    }
  }

  throw new ErrorLlm(detalles);
}
