import { describe, expect, it } from 'vitest';
import { validarSalida } from './guardrails.js';

describe('validarSalida', () => {
  it('deja pasar una respuesta normal', () => {
    const r = validarSalida('El perfil muestra 3 años de experiencia en mantenimiento preventivo.');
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

  it('bloquea recomendaciones de contratación', () => {
    const r = validarSalida('Recomiendo contratar a este candidato.');
    expect(r.bloqueado).toBe(true);
    expect(r.motivo).toBe('recomendacion');
    expect(r.texto).toContain('No puedo emitir recomendaciones');
  });

  it('bloquea puntajes y rankings', () => {
    const r = validarSalida('Le doy un puntaje de 8/10.');
    expect(r.bloqueado).toBe(true);
    expect(r.motivo).toBe('recomendacion');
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
