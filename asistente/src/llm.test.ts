import { describe, expect, it, vi } from 'vitest';
import { ErrorLlm, generar } from './llm.js';

const mensajes = [{ role: 'user' as const, content: 'hola' }];

function respuesta(texto: string): Response {
  return new Response(JSON.stringify({ choices: [{ message: { content: texto } }] }), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  });
}

describe('generar', () => {
  it('usa el segundo proveedor cuando el primero devuelve 429', async () => {
    const fetchImpl = vi
      .fn()
      .mockResolvedValueOnce(new Response('', { status: 429 }))
      .mockResolvedValueOnce(respuesta('respuesta de respaldo'));

    const r = await generar(mensajes, {
      fetchImpl: fetchImpl as unknown as typeof fetch,
      cadena: 'groq:modelo-a,openrouter:modelo-b',
      claves: { groq: 'g', openrouter: 'o' },
      timeoutMs: 1000,
      maxTokens: 10,
    });

    expect(r).toEqual({ texto: 'respuesta de respaldo', modelo: 'openrouter:modelo-b' });
    expect(fetchImpl).toHaveBeenCalledTimes(2);
  });

  it('detecta un error dentro de un HTTP 200 y prueba el siguiente', async () => {
    const fetchImpl = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ error: { message: 'upstream caído' } }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        }),
      )
      .mockResolvedValueOnce(respuesta('segunda respuesta'));

    const r = await generar(mensajes, {
      fetchImpl: fetchImpl as unknown as typeof fetch,
      cadena: 'groq:modelo-a,openrouter:modelo-b',
      claves: { groq: 'g', openrouter: 'o' },
      timeoutMs: 1000,
    });

    expect(r.modelo).toBe('openrouter:modelo-b');
    expect(r.texto).toBe('segunda respuesta');
  });

  it('prueba el siguiente proveedor si la respuesta viene vacía', async () => {
    const fetchImpl = vi
      .fn()
      .mockResolvedValueOnce(respuesta('   '))
      .mockResolvedValueOnce(respuesta('contenido'));

    const r = await generar(mensajes, {
      fetchImpl: fetchImpl as unknown as typeof fetch,
      cadena: 'groq:modelo-a,openrouter:modelo-b',
      claves: { groq: 'g', openrouter: 'o' },
      timeoutMs: 1000,
    });

    expect(r.texto).toBe('contenido');
  });

  it('lanza ErrorLlm si ningún proveedor tiene clave', async () => {
    await expect(
      generar(mensajes, {
        fetchImpl: vi.fn() as unknown as typeof fetch,
        cadena: 'groq:modelo-a,openrouter:modelo-b',
        claves: { groq: '', openrouter: '' },
      }),
    ).rejects.toBeInstanceOf(ErrorLlm);
  });

  it('no envía claves en el texto de los mensajes', async () => {
    const fetchImpl = vi.fn().mockResolvedValue(respuesta('ok'));
    await generar(mensajes, {
      fetchImpl: fetchImpl as unknown as typeof fetch,
      cadena: 'groq:modelo-a',
      claves: { groq: 'secreto-123' },
    });

    const [, opciones] = fetchImpl.mock.calls[0] as [string, RequestInit];
    expect(String(opciones.body)).not.toContain('secreto-123');
    expect((opciones.headers as Record<string, string>).Authorization).toBe('Bearer secreto-123');
  });

  it('agrupa los modelos OpenRouter en una sola petición con models y reasoning off', async () => {
    const fetchImpl = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          model: 'google/gemma-4-26b-a4b-it',
          choices: [{ message: { content: 'respuesta conversacional' } }],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      ),
    );

    const r = await generar(mensajes, {
      fetchImpl: fetchImpl as unknown as typeof fetch,
      cadena:
        'openrouter:google/gemma-4-26b-a4b-it:free,openrouter:dots-studio/dots-3-note-preview:free,openrouter:xingchen-agi/xing4.0-29b-a4b:free',
      claves: { openrouter: 'o' },
      timeoutMs: 1000,
    });

    expect(fetchImpl).toHaveBeenCalledTimes(1);
    const [, opciones] = fetchImpl.mock.calls[0] as [string, RequestInit];
    const cuerpo = JSON.parse(String(opciones.body)) as Record<string, unknown>;
    expect(cuerpo.model).toBe('google/gemma-4-26b-a4b-it:free');
    expect(cuerpo.models).toEqual([
      'dots-studio/dots-3-note-preview:free',
      'xingchen-agi/xing4.0-29b-a4b:free',
    ]);
    expect(cuerpo.reasoning).toEqual({ enabled: false });
    expect(cuerpo.provider).toEqual({ sort: 'throughput', allow_fallbacks: true });
    expect(r).toEqual({ texto: 'respuesta conversacional', modelo: 'google/gemma-4-26b-a4b-it' });
  });

  it('no envía reasoning ni provider a Groq', async () => {
    const fetchImpl = vi.fn().mockResolvedValue(respuesta('ok'));
    await generar(mensajes, {
      fetchImpl: fetchImpl as unknown as typeof fetch,
      cadena: 'groq:openai/gpt-oss-20b',
      claves: { groq: 'g' },
    });

    const [, opciones] = fetchImpl.mock.calls[0] as [string, RequestInit];
    const cuerpo = JSON.parse(String(opciones.body)) as Record<string, unknown>;
    expect(cuerpo.reasoning).toBeUndefined();
    expect(cuerpo.provider).toBeUndefined();
    expect(cuerpo.model).toBe('openai/gpt-oss-20b');
  });
});
