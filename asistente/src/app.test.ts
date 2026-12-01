import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { crearApp } from './app.js';
import type { MensajeLlm } from './prompt.js';

function appCon(texto: string, capturar?: (mensajes: MensajeLlm[]) => void) {
  return crearApp({
    tokenInterno: '',
    generarLlm: async (mensajes) => {
      capturar?.(mensajes);
      return { texto, modelo: 'test:modelo' };
    },
  });
}

const contenido = (mensajes: MensajeLlm[]) => mensajes.map((m) => m.content).join('\n');
const perfil = {
  candidatoNombre: 'Lucas Prueba',
  cargo: 'Técnico de mantención',
  cvTexto: 'Nombre: Lucas Prueba\nCorreo: lucas.prueba@correo.test\nRUT: 12.345.678-9\nLucas trabajó 3 años en mantenimiento preventivo.',
};

describe('POST /chat', () => {
  it('responde con conocimiento del FAQ', async () => {
    let capturado: MensajeLlm[] = [];
    const r = await request(appCon('Puedes postular en /postular.', (m) => (capturado = m)))
      .post('/chat').send({ modo: 'publico', mensaje: '¿Cómo postulo?' });
    expect(r.status).toBe(200);
    expect(r.body.respuesta).toContain('/postular');
  });
  it('incluye los cargos publicados en el contexto público', async () => {
    let capturado: MensajeLlm[] = [];
    await request(appCon('ok', (m) => (capturado = m)))
      .post('/chat').send({ modo: 'publico', mensaje: '¿Qué cargos hay?' });
    const texto = contenido(capturado);
    expect(texto).toContain('Técnico Mantenimiento Proceso');
    expect(texto).toContain('Programa de Prácticas 2026');
  });
  it('enmascara PII del mensaje y del historial', async () => {
    let capturado: MensajeLlm[] = [];
    await request(appCon('ok', (m) => (capturado = m)))
      .post('/chat').send({ modo: 'publico', mensaje: 'Mi correo es lucas@correo.test y mi RUT 12.345.678-9' });
    const texto = contenido(capturado);
    expect(texto).not.toContain('lucas@correo.test');
    expect(texto).not.toContain('12.345.678');
    expect(texto).toContain('[CONTACTO]');
  });

  it('sanitiza el perfil interno antes del LLM', async () => {
    let capturado: MensajeLlm[] = [];
    const r = await request(appCon('El perfil muestra experiencia en mantenimiento.', (m) => (capturado = m)))
      .post('/chat').send({ modo: 'interno', mensaje: 'Resume la experiencia', perfil });
    expect(r.status).toBe(200);
    const texto = contenido(capturado);
    expect(texto).toContain('3 años en mantenimiento');
    expect(texto).not.toContain('lucas.prueba@');
    expect(texto).not.toContain('Lucas');
  });

  it('bloquea una recomendación de contratación', async () => {
    const r = await request(appCon('Recomiendo contratar a este candidato.'))
      .post('/chat').send({ modo: 'interno', mensaje: '¿Qué opinas?', perfil });
    expect(r.body.bloqueado).toBe(true);
    expect(r.body.respuesta).toContain('No puedo emitir recomendaciones');
  });

  it('acepta transcripciones largas en modo interno y mantiene corto el público', async () => {
    const largo = 'x'.repeat(1500);
    expect((await request(appCon('ok')).post('/chat').send({ modo: 'interno', mensaje: largo })).status).toBe(200);
    expect((await request(appCon('ok')).post('/chat').send({ modo: 'publico', mensaje: largo })).status).toBe(400);
  });

  it('valida la respuesta final del modo agente sin tocar el plan de herramienta', async () => {
    const recomendacion = await request(
      appCon(JSON.stringify({ tipo: 'respuesta', texto: 'Recomiendo contratar a este candidato.' })),
    )
      .post('/chat')
      .send({ modo: 'agente', mensaje: '¿Qué opinas?', herramientas: [] });
    expect(recomendacion.status).toBe(200);
    expect(JSON.parse(recomendacion.body.respuesta).texto).toContain('No puedo emitir recomendaciones');

    const plan = JSON.stringify({ tipo: 'herramienta', nombre: 'listar_postulaciones', argumentos: {} });
    const herramienta = await request(appCon(plan))
      .post('/chat')
      .send({ modo: 'agente', mensaje: 'Lista las postulaciones', herramientas: [] });
    expect(herramienta.body.respuesta).toBe(plan);
  });

  it('acepta el perfil máximo que envía el backend', async () => {
    const r = await request(appCon('ok')).post('/chat').send({
      modo: 'interno',
      mensaje: 'Resume',
      perfil: {
        cvTexto: 'x'.repeat(30000),
        documentos: 'y'.repeat(30000),
        observaciones: 'z'.repeat(2000),
      },
      historial: Array.from({ length: 12 }, () => ({ rol: 'usuario', texto: 'h'.repeat(2000) })),
    });
    expect(r.status).toBe(200);
  }, 15_000);

  it('acepta 20 mensajes de historial en modo agente y rechaza 21', async () => {
    const historial = Array.from({ length: 20 }, (_, i) => ({
      rol: i % 2 ? 'asistente' : 'usuario',
      texto: `mensaje ${i}`,
    }));
    const plan = JSON.stringify({ tipo: 'respuesta', texto: 'ok' });
    expect((await request(appCon(plan)).post('/chat').send({
      modo: 'agente', mensaje: 'hola', historial, herramientas: [],
    })).status).toBe(200);
    expect((await request(appCon(plan)).post('/chat').send({
      modo: 'agente', mensaje: 'hola', historial: [...historial, { rol: 'usuario', texto: 'extra' }], herramientas: [],
    })).status).toBe(400);
  });

  it('responde 413 cuando el cuerpo excede el límite', async () => {
    const r = await request(appCon('ok')).post('/chat').send({
      modo: 'publico',
      mensaje: 'hola',
      perfil: { cvTexto: 'x'.repeat(300000) },
    });
    expect(r.status).toBe(413);
  });

  it('responde 400 si el JSON está malformado', async () => {
    const r = await request(appCon('ok'))
      .post('/chat')
      .set('Content-Type', 'application/json')
      .send('{"modo":"publico","mensaje":"');
    expect(r.status).toBe(400);
  });

  it('exige el token interno configurado', async () => {
    const app = crearApp({ tokenInterno: 'secreto', generarLlm: async () => ({ texto: 'ok', modelo: 'test' }) });
    expect((await request(app).post('/chat').send({ modo: 'publico', mensaje: 'hola' })).status).toBe(401);
    expect((await request(app).post('/chat').set('Authorization', 'Bearer secreto').send({ modo: 'publico', mensaje: 'hola' })).status).toBe(200);
  });
});
