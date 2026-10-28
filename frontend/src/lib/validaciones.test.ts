import { describe, expect, it } from 'vitest';
import { validarSolicitud } from './validaciones';

const valida = { candidatoId: 'c1', cargo: 'Operador', familia: 'Operativo' as const, fechaSolicitud: '2026-10-28', responsableId: '', observaciones: '' };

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
