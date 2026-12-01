import { afterEach, describe, expect, it, vi } from 'vitest';
import { ErrorLlm, generar } from './llm.js';

const mensajes = [{ role: 'user' as const, content: 'hola' }];
const respuesta = (texto: string) =>
  new Response(JSON.stringify({ choices: [{ message: { content: texto } }] }), { status: 200, headers: { 'Content-Type': 'application/json' } });
const opciones = (fetchImpl: ReturnType<typeof vi.fn>) => fetchImpl.mock.calls[0] as [string, RequestInit];

describe('generar', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('aplica el timeout como presupuesto total y no uno por proveedor', async () => {
    vi.useFakeTimers();
    const fetchImpl = vi.fn((_url: string, init?: RequestInit) => new Promise((_resolver, rechazar) => {
      init?.signal?.addEventListener('abort', () => rechazar(new Error('abortado')));
    }));
    const promesa = generar(mensajes, {
      fetchImpl: fetchImpl as unknown as typeof fetch,
      cadena: 'groq:a,openrouter:b,openrouter:c',
      claves: { groq: 'g', openrouter: 'o' },
      timeoutMs: 30,
    });
    const rechazo = expect(promesa).rejects.toBeInstanceOf(ErrorLlm);

    await vi.advanceTimersByTimeAsync(31);
    await rechazo;
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });

  it('pasa al siguiente proveedor si la respuesta se corta por longitud', async () => {
    const cortada = new Response(JSON.stringify({
      choices: [{ message: { content: 'parcial' }, finish_reason: 'length' }],
    }), { status: 200, headers: { 'Content-Type': 'application/json' } });
    const fetchImpl = vi.fn().mockResolvedValueOnce(cortada).mockResolvedValueOnce(respuesta('completa'));
    const r = await generar(mensajes, {
      fetchImpl: fetchImpl as unknown as typeof fetch,
      cadena: 'groq:a,openrouter:b',
      claves: { groq: 'g', openrouter: 'o' },
    });
    expect(r).toEqual({ texto: 'completa', modelo: 'openrouter:b' });
    expect(fetchImpl).toHaveBeenCalledTimes(2);
  });

  it('usa el segundo proveedor cuando el primero devuelve 429', async () => {
    const fetchImpl = vi.fn().mockResolvedValueOnce(new Response('', { status: 429 })).mockResolvedValueOnce(respuesta('respaldo'));
    const r = await generar(mensajes, { fetchImpl: fetchImpl as unknown as typeof fetch, cadena: 'groq:a,openrouter:b', claves: { groq: 'g', openrouter: 'o' } });
    expect(r).toEqual({ texto: 'respaldo', modelo: 'openrouter:b' });
    expect(fetchImpl).toHaveBeenCalledTimes(2);
  });

  it('no envía claves en el texto de los mensajes', async () => {
    const fetchImpl = vi.fn().mockResolvedValue(respuesta('ok'));
    await generar(mensajes, { fetchImpl: fetchImpl as unknown as typeof fetch, cadena: 'groq:a', claves: { groq: 'secreto-123' } });
    const [, opcionesPeticion] = opciones(fetchImpl);
    expect(String(opcionesPeticion.body)).not.toContain('secreto-123');
    expect((opcionesPeticion.headers as Record<string, string>).Authorization).toBe('Bearer secreto-123');
  });

  it('lanza ErrorLlm si ningún proveedor tiene clave', async () => {
    await expect(generar(mensajes, { fetchImpl: vi.fn() as unknown as typeof fetch, cadena: 'groq:a,openrouter:b', claves: { groq: '', openrouter: '' } })).rejects.toBeInstanceOf(ErrorLlm);
  });

  it('agrupa los modelos OpenRouter en una petición con models y reasoning off', async () => {
    const fetchImpl = vi.fn().mockResolvedValue(new Response(JSON.stringify({ model: 'google/gemma', choices: [{ message: { content: 'ok' } }] }), { status: 200 }));
    const r = await generar(mensajes, {
      fetchImpl: fetchImpl as unknown as typeof fetch,
      cadena: 'openrouter:google/gemma:free,openrouter:dots:free,openrouter:xingchen:free',
      claves: { openrouter: 'o' },
    });
    const cuerpo = JSON.parse(String(opciones(fetchImpl)[1].body)) as Record<string, unknown>;
    expect(fetchImpl).toHaveBeenCalledTimes(1);
    expect(cuerpo.models).toEqual(['dots:free', 'xingchen:free']);
    expect(cuerpo.reasoning).toEqual({ enabled: false });
    expect(r.texto).toBe('ok');
  });

  it('no envía reasoning ni provider a Groq', async () => {
    const fetchImpl = vi.fn().mockResolvedValue(respuesta('ok'));
    await generar(mensajes, { fetchImpl: fetchImpl as unknown as typeof fetch, cadena: 'groq:gpt-oss', claves: { groq: 'g' } });
    const cuerpo = JSON.parse(String(opciones(fetchImpl)[1].body)) as Record<string, unknown>;
    expect(cuerpo.reasoning).toBeUndefined();
    expect(cuerpo.provider).toBeUndefined();
  });

  it('usa OpenCode Go con sesión y sin extras de OpenRouter', async () => {
    const fetchImpl = vi.fn().mockResolvedValue(respuesta('ok'));
    await generar(mensajes, {
      fetchImpl: fetchImpl as unknown as typeof fetch,
      cadena: 'opencode:deepseek-v4.1-flash',
      claves: { opencode: 'oc_sk_test' },
      sesion: 'conv-123',
    });
    const [url, opcionesPeticion] = opciones(fetchImpl);
    const headers = opcionesPeticion.headers as Record<string, string>;
    const cuerpo = JSON.parse(String(opcionesPeticion.body)) as Record<string, unknown>;
    expect(url).toBe('https://opencode.ai/inference/go/openai/v1/chat/completions');
    expect(headers.Authorization).toBe('Bearer oc_sk_test');
    expect(headers['x-opencode-session']).toBe('conv-123');
    expect(cuerpo.model).toBe('deepseek-v4.1-flash');
    expect(cuerpo.reasoning).toBeUndefined();
    expect(cuerpo.provider).toBeUndefined();
  });
});
