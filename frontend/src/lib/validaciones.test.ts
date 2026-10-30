import { describe, expect, it } from 'vitest';
import { validarCandidato, validarSolicitud } from './validaciones';

const valida = { candidatoId: 'c1', cargo: 'Operador', familia: 'Operativo' as const, fechaSolicitud: '2026-10-28', responsableId: '', observaciones: '' };

const candidatoValido = {
  nombre: 'Pedro Ficticio',
  correo: 'pedro@correo.test',
  telefono: '+56 9 1111 1111',
  cargo: 'Operador de planta',
  familia: 'Operativo' as const,
};

describe('validarCandidato', () => {
  it('acepta un candidato completo', () => {
    expect(validarCandidato(candidatoValido)).toEqual({});
  });

  it('marca todos los campos obligatorios', () => {
    expect(Object.keys(validarCandidato({ nombre: '', correo: '', telefono: '', cargo: '', familia: '' })).sort()).toEqual([
      'cargo',
      'correo',
      'familia',
      'nombre',
      'telefono',
    ]);
  });

  it('valida nombre, correo, teléfono y largos', () => {
    const e = validarCandidato({
      ...candidatoValido,
      nombre: ' Pe ',
      correo: 'no-es-correo',
      telefono: '123',
      cargo: 'x'.repeat(121),
    });
    expect(e).toEqual({
      nombre: 'El nombre debe tener al menos 3 caracteres',
      correo: 'Ingresa un correo válido',
      telefono: 'Usa el formato +56 9 XXXX XXXX',
      cargo: 'Máximo 120 caracteres',
    });
  });
});

describe('validarSolicitud', () => {
  it('acepta una solicitud completa (responsable y observaciones son opcionales)', () => {
    expect(validarSolicitud(valida)).toEqual({});
  });

  it('marca candidato, cargo y familia obligatorios', () => {
    expect(Object.keys(validarSolicitud({ ...valida, candidatoId: '', cargo: ' ', familia: '' })).sort()).toEqual(['candidatoId', 'cargo', 'familia']);
  });

  it('valida largos máximos y formato de fecha', () => {
    const e = validarSolicitud({ ...valida, cargo: 'x'.repeat(121), observaciones: 'x'.repeat(1001), fechaSolicitud: '28/10/2026' });
    expect(e).toEqual({ cargo: 'Máximo 120 caracteres', observaciones: 'Máximo 1000 caracteres', fechaSolicitud: 'Fecha inválida' });
  });
});
