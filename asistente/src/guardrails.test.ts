import { describe, expect, it } from 'vitest';
import { validarSalida } from './guardrails.js';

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
      'Le doy un puntaje de 8/10.',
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

  it('maneja respuestas vacías', () => {
    const r = validarSalida('   ');
    expect(r.bloqueado).toBe(true);
    expect(r.motivo).toBe('vacio');
  });
});
