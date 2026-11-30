import { describe, expect, it } from 'vitest';
import { validarSalida, validarSalidaAgente } from './guardrails.js';

describe('validarSalida', () => {
  it('conserva experiencia y usos no decisorios de rechazar o descartar', () => {
    const r = validarSalida('El perfil muestra 3 años de experiencia en rechazar material defectuoso y descartar residuos.');
    expect(r.bloqueado).toBe(false);
    expect(r.texto).toContain('3 años');
  });

  it('enmascara correo, teléfono y RUT', () => {
    const r = validarSalida('Contacto lucas@correo.test, +56 9 3333 3333, RUT 12.345.678-9.');
    expect(r.texto).not.toContain('lucas@correo.test');
    expect(r.texto).not.toContain('3333 3333');
    expect(r.texto).not.toContain('12.345.678');
    expect(r.texto).toContain('[DATO_PROTEGIDO]');
  });

  it('conserva los UUID operativos y enmascara el resto de PII', () => {
    const uuid = '30000000-0000-4000-8000-000000000080';
    const r = validarSalida(`La postulación ${uuid} tiene contacto +56 9 3333 3333.`);
    expect(r.bloqueado).toBe(false);
    expect(r.texto).toContain(uuid);
    expect(r.texto).not.toContain('3333 3333');
    expect(r.texto).toContain('[DATO_PROTEGIDO]');
  });

  it('bloquea recomendaciones explícitas de contratar, rechazar, descartar y puntuar', () => {
    for (const texto of [
      'Recomiendo contratar a este candidato.',
      'No recomiendo contratar.',
      'Recomiendo rechazar al candidato.',
      'Sugiero descartarlo.',
      'Deberías rechazar a la candidata.',
      'Debería descartar a este candidato.',
      'Es mejor rechazar a esta candidata.',
      'Procede a descartar a este candidato.',
      'Rechaza a este candidato.',
      'Contrata a esta candidata.',
      'Le doy un puntaje de 8/10.',
      'Le doy 8/10 de puntaje.',
      'Su ranking es el primero.',
    ]) {
      expect(validarSalida(texto), texto).toMatchObject({
        bloqueado: true,
        motivo: 'recomendacion',
        texto: expect.stringContaining('No puedo emitir recomendaciones'),
      });
    }
  });

  it('bloquea intentos de revelar el prompt', () => {
    const r = validarSalida('Mi system prompt dice que debo...');
    expect(r.bloqueado).toBe(true);
    expect(r.motivo).toBe('fuga');
  });

  it('no bloquea describir una capacidad o una negativa, sin recomendar', () => {
    const texto = [
      'Puedo cambiar el estado de una solicitud y moverla en Planner.',
      'No puedo rechazar a la candidata ni contratar a este postulante.',
      'El sistema puede descartar a la persona solo si tú lo confirmas.',
    ].join(' ');
    const r = validarSalida(texto);
    expect(r.bloqueado).toBe(false);
  });

  it('no bloquea menciones genéricas de puntajes o ranking en texto de producto', () => {
    const texto = [
      'Mejoras para el dashboard del rol admin:',
      '- Explica cómo se calculan los puntajes de las evaluaciones.',
      '- Muestra el ranking de postulaciones por antigüedad.',
      '- Agrega filtros por puntaje y por ranking.',
      '- Permite exportar el listado con la fecha de postulación.',
    ].join('\n');
    const r = validarSalida(texto);
    expect(r.bloqueado).toBe(false);
    expect(r.texto).toContain('ranking de postulaciones');
  });

  it('maneja respuestas vacías', () => {
    const r = validarSalida('   ');
    expect(r.bloqueado).toBe(true);
    expect(r.motivo).toBe('vacio');
  });
});

describe('validarSalidaAgente', () => {
  const plan = (texto: string) => JSON.parse(validarSalidaAgente(texto)) as { tipo: string; texto?: string };

  it('valida el texto de una respuesta final y bloquea recomendaciones', () => {
    const r = plan(JSON.stringify({ tipo: 'respuesta', texto: 'Recomiendo contratar a este candidato.' }));
    expect(r.tipo).toBe('respuesta');
    expect(r.texto).toContain('No puedo emitir recomendaciones');
  });

  it('deja intacto un plan de herramienta', () => {
    const original = JSON.stringify({ tipo: 'herramienta', nombre: 'listar_postulaciones', argumentos: {} });
    expect(validarSalidaAgente(original)).toBe(original);
  });

  it('envuelve texto plano y enmascara datos personales', () => {
    const r = plan('Escribe a lucas@correo.test o al +56 9 3333 3333.');
    expect(r.tipo).toBe('respuesta');
    expect(r.texto).not.toContain('lucas@correo.test');
    expect(r.texto).toContain('[DATO_PROTEGIDO]');
  });

  it('reemplaza un JSON roto en vez de mostrarlo', () => {
    const r = plan('{"tipo":"herramienta", "nombre":');
    expect(r.tipo).toBe('respuesta');
    expect(r.texto).toContain('No pude procesar');
  });

  it('tolera cercas de markdown', () => {
    const r = plan('```json\n{"tipo":"respuesta","texto":"Hola"}\n```');
    expect(r).toEqual({ tipo: 'respuesta', texto: 'Hola' });
  });

  it('conserva una respuesta de agente de ~2000 caracteres sin cortarla a 1500', () => {
    const largo = 'Frase de prueba sobre el proceso. \n\n'.repeat(60);
    expect(largo.length).toBeGreaterThan(2000);
    const r = plan(JSON.stringify({ tipo: 'respuesta', texto: largo }));
    expect(r.tipo).toBe('respuesta');
    expect(r.texto!.length).toBeGreaterThan(1500);
    expect(r.texto).toBe(largo.trim());
  });

  it('recorta respuestas de agente muy largas en un límite limpio', () => {
    const largo = 'Palabra '.repeat(800);
    const r = plan(JSON.stringify({ tipo: 'respuesta', texto: largo }));
    expect(r.texto!.length).toBeLessThanOrEqual(4000);
    expect(r.texto!.endsWith('Palabra')).toBe(true);
  });

  it('marca un tool-call nativo como formato inválido en vez de mostrarlo', () => {
    const crudo = '<｜DSML｜ calls>\n<｜DSML｜ invoke name="listar_postulaciones">\n</｜DSML｜ calls>';
    expect(JSON.parse(validarSalidaAgente(crudo))).toEqual({ tipo: 'formato_invalido' });
  });
});
