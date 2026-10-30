import { afterEach, describe, expect, it, vi } from 'vitest';
import { apiCandidatos } from './candidatos';

const CANDIDATO = {
  id: '10000000-0000-4000-8000-000000000001',
  nombre: 'Pedro Ficticio',
  correo: 'pedro@correo.test',
  telefono: '+56 9 1111 1111',
  cargo: 'Operador de planta',
  familia: 'Operativo',
  creadoEn: '2026-10-01T00:00:00Z',
  actualizadoEn: '2026-10-01T00:00:00Z',
};

const nuevo = {
  nombre: '  María Ejemplo ',
  correo: ' MARIA@Correo.TEST ',
  telefono: ' +56 9 2222 2222 ',
  cargo: ' Ingeniera de procesos ',
  familia: 'Profesional B C' as const,
};

afterEach(() => vi.unstubAllGlobals());

function respuesta(cuerpo: unknown, status = 200) {
  return Promise.resolve(new Response(JSON.stringify(cuerpo), { status, headers: { 'Content-Type': 'application/json' } }));
}

describe('apiCandidatos', () => {
  it('lista con búsqueda opcional', async () => {
    const fetch = vi.fn(() => respuesta([CANDIDATO]));
    vi.stubGlobal('fetch', fetch);
    expect(await apiCandidatos.listar('pedro')).toEqual([CANDIDATO]);
    expect(fetch).toHaveBeenCalledWith('http://localhost:3000/api/candidatos?q=pedro', expect.anything());
    await apiCandidatos.listar();
    expect(fetch).toHaveBeenLastCalledWith('http://localhost:3000/api/candidatos', expect.anything());
  });

  it('obtiene, crea y actualiza', async () => {
    const fetch = vi.fn(() => respuesta(CANDIDATO));
    vi.stubGlobal('fetch', fetch);

    expect(await apiCandidatos.obtener(CANDIDATO.id)).toEqual(CANDIDATO);
    expect(fetch).toHaveBeenLastCalledWith(`http://localhost:3000/api/candidatos/${CANDIDATO.id}`, expect.anything());

    await apiCandidatos.crear(nuevo);
    expect(fetch).toHaveBeenLastCalledWith(
      'http://localhost:3000/api/candidatos',
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({
          nombre: 'María Ejemplo',
          correo: 'maria@correo.test',
          telefono: '+56 9 2222 2222',
          cargo: 'Ingeniera de procesos',
          familia: 'Profesional B C',
        }),
      }),
    );

    await apiCandidatos.actualizar(CANDIDATO.id, nuevo);
    expect(fetch).toHaveBeenLastCalledWith(
      `http://localhost:3000/api/candidatos/${CANDIDATO.id}`,
      expect.objectContaining({ method: 'PUT' }),
    );
  });
});
