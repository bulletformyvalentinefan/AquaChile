import { describe, expect, it } from 'vitest';
import { crearClienteAsistente, type ChatAsistenteRequest } from './asistente.cliente.js';

const perfil: ChatAsistenteRequest['perfil'] = {
  candidatoNombre: 'Lucas Prueba',
  cargo: 'Técnico de mantención',
  familiaCargo: 'Técnico B C',
  estado: 'En proceso',
  responsable: 'Elena Evaluadora',
  observaciones: '',
  cvTexto: 'Lucas Prueba\nlucas@correo.test\n+56 9 1234 5678\nExperiencia en mantenimiento preventivo.',
  documentos: 'Archivos en la carpeta:\n- cv: cv-lucas.pdf (5 KB)',
};

function clienteLocal() {
  return crearClienteAsistente({ nodeEnv: 'development' });
}

describe('cliente remoto del asistente', () => {
  it('reintenta una vez un corte transitorio del pod', async () => {
    let llamadas = 0;
    const fetchImpl = (async () => {
      llamadas += 1;
      if (llamadas === 1) throw new Error('socket hang up');
      return new Response(JSON.stringify({ respuesta: 'ok', modelo: 'test' }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }) as unknown as typeof fetch;
    const cliente = crearClienteAsistente({ url: 'http://asistente', nodeEnv: 'production', fetchImpl });

    const r = await cliente.chat({ modo: 'interno', mensaje: 'hola', historial: [] });

    expect(r.respuesta).toBe('ok');
    expect(llamadas).toBe(2);
  });
});

describe('cliente local del asistente', () => {
  it('usa el CV y los archivos para sugerir preguntas sin LLM', async () => {
    const r = await clienteLocal().chat({
      modo: 'interno',
      mensaje: 'Prepara preguntas de entrevista',
      historial: [],
      perfil,
    });
    expect(r.modelo).toBe('mock-local');
    expect(r.respuesta).toContain('Preguntas sugeridas');
    expect(r.respuesta).toContain('cv-lucas.pdf');
  });

  it('enmascara correo y teléfono al mostrar el texto del CV', async () => {
    const r = await clienteLocal().chat({
      modo: 'interno',
      mensaje: 'Resume la experiencia',
      historial: [],
      perfil,
    });
    expect(r.respuesta).toContain('[correo]');
    expect(r.respuesta).toContain('[teléfono]');
    expect(r.respuesta).not.toContain('lucas@correo.test');
    expect(r.respuesta).not.toContain('+56 9 1234 5678');
  });
});
