import { describe, expect, it, vi } from 'vitest';
import { storageEnMemoria } from '../test/utils';
import { SOLICITUDES_EJEMPLO } from './datos-ejemplo';
import { aFilaCambios, aFilaNueva, crearRepositorioLocal, crearRepositorioSupabase } from './repositorio';
import { SOLICITUD_VACIA } from './solicitudes';
import type { SolicitudInput } from './types';

const input: SolicitudInput = {
  ...SOLICITUD_VACIA,
  reclutador: 'Belén del Río',
  candidato: '  Ana Pérez ',
  origen: 'Interno',
  familia: 'Administrativo',
  cargo: 'Asistente',
  ubicacion: 'Oficina central',
  ceco: '1050',
  cvNombre: 'cv.pdf',
  descriptorNombre: 'd.pdf',
  esReferido: true,
};

describe('repositorio local', () => {
  it('parte con los datos de ejemplo', async () => {
    const repo = crearRepositorioLocal(storageEnMemoria());
    expect(await repo.listar()).toHaveLength(SOLICITUDES_EJEMPLO.length);
  });

  it('crea en estado inicial y persiste en el storage', async () => {
    const storage = storageEnMemoria();
    const repo = crearRepositorioLocal(storage);
    const nueva = await repo.crear(input);
    expect(nueva.estado).toBe('Evaluación recibida');
    // "Es referido" solo aplica a candidatos externos.
    expect(nueva.esReferido).toBe(false);
    const otroRepo = crearRepositorioLocal(storage);
    expect((await otroRepo.listar())[0].id).toBe(nueva.id);
  });

  it('actualiza y falla si el id no existe', async () => {
    const repo = crearRepositorioLocal(storageEnMemoria());
    const act = await repo.actualizar('ej-6', { estado: 'Entrevista agendada', fechaEntrevista: '2026-11-01' });
    expect(act).toMatchObject({ estado: 'Entrevista agendada', fechaEntrevista: '2026-11-01' });
    await expect(repo.actualizar('no-existe', {})).rejects.toThrow('no encontrada');
  });
});

describe('mapeo a columnas de Supabase', () => {
  it('convierte a snake_case y limpia espacios', () => {
    const fila = aFilaNueva(input);
    expect(fila.candidato).toBe('Ana Pérez');
    expect(fila).toMatchObject({ requiere_referencias: false, cv_nombre: 'cv.pdf', es_referido: false });
  });

  it('solo envía los cambios presentes', () => {
    expect(aFilaCambios({ estado: 'Entrevista realizada' })).toEqual({ estado: 'Entrevista realizada' });
    expect(aFilaCambios({ categoria: null, fechaEnvio: '2026-10-10' })).toEqual({ categoria: null, fecha_envio: '2026-10-10' });
  });
});

describe('repositorio Supabase (cliente simulado)', () => {
  it('lista ordenado y traduce las filas', async () => {
    const order = vi.fn().mockResolvedValue({
      data: [{ id: 'x', creada_en: '2026-10-01T00:00:00Z', candidato: 'Ana', cv_nombre: 'cv.pdf', estado: 'Informe enviado', fecha_envio: '2026-10-02' }],
      error: null,
    });
    const from = vi.fn(() => ({ select: () => ({ order }) }));
    const repo = crearRepositorioSupabase({ from } as never);

    const [s] = await repo.listar();
    expect(from).toHaveBeenCalledWith('solicitudes');
    expect(order).toHaveBeenCalledWith('creada_en', { ascending: false });
    expect(s).toMatchObject({ id: 'x', candidato: 'Ana', cvNombre: 'cv.pdf', fechaEnvio: '2026-10-02' });
  });

  it('propaga el error de Supabase', async () => {
    const from = vi.fn(() => ({ select: () => ({ order: () => Promise.resolve({ data: null, error: { message: 'permiso denegado' } }) }) }));
    const repo = crearRepositorioSupabase({ from } as never);
    await expect(repo.listar()).rejects.toThrow('permiso denegado');
  });
});
