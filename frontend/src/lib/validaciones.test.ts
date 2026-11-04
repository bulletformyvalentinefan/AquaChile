import { afterEach, describe, expect, it, vi } from 'vitest';
import { apiCandidatos } from '../api/candidatos';
import { apiPostulaciones } from '../api/postulaciones';
import { hoyIso, validarCandidato, validarPostulacion } from './validaciones';

describe('hoyIso', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('usa la fecha de Chile y no la de UTC', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-11-01T02:30:00Z'));

    expect(hoyIso()).toBe('2026-10-31');
  });
});

it('acepta teléfonos con o sin espacios y envía el formato que exige el backend', async () => {
  const candidato = { nombre: 'Persona Ficticia', correo: 'persona@example.test', telefono: '+56900000000', cargo: 'Admin', familia: 'Administrativo' as const };
  const postulacion = { ...candidato, telefono: '+56 9 0000 0000', mensaje: '', cvUrl: '', consentimiento: true };
  expect(validarCandidato(candidato)).toEqual({});
  expect(validarPostulacion(postulacion)).toEqual({});
  expect(validarCandidato({ ...candidato, telefono: '+5690000000' }).telefono).toBeDefined();

  const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation(async () => new Response('{}', { status: 201 }));
  try {
    await apiCandidatos.crear(candidato);
    await apiPostulaciones.crear(postulacion);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    for (const [, opciones] of fetchMock.mock.calls) {
      expect(JSON.parse(String(opciones?.body)).telefono).toBe('+56 9 0000 0000');
    }
  } finally {
    fetchMock.mockRestore();
  }
});
