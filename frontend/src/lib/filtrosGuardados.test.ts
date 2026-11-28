import { beforeEach, describe, expect, it } from 'vitest';
import {
  agregarFiltroGuardado,
  CLAVE_FILTROS,
  eliminarFiltroGuardado,
  leerFiltrosGuardados,
  MAX_FILTROS,
} from './filtrosGuardados';

beforeEach(() => localStorage.clear());

describe('filtros guardados', () => {
  it('guarda solo criterios permitidos y descarta la búsqueda por nombre', () => {
    agregarFiltroGuardado('Pendientes operativos', {
      q: 'Pedro Ficticio',
      estado: 'Pendiente',
      familia: 'Operativo',
      etapa: 'Entrevista Agendada',
      sinResponsable: 'true',
      desde: '2026-11-01',
      offset: 40,
    });
    const [vista] = leerFiltrosGuardados();
    expect(vista.nombre).toBe('Pendientes operativos');
    expect(vista.filtros).toEqual({
      estado: 'Pendiente',
      etapa: 'Entrevista Agendada',
      familia: 'Operativo',
      sinResponsable: 'true',
      desde: '2026-11-01',
    });
  });

  it('reemplaza la vista con el mismo nombre y conserva las demás', () => {
    agregarFiltroGuardado('Mías', { estado: 'Pendiente' });
    agregarFiltroGuardado('Estancadas', { estancadas: 'true' });
    agregarFiltroGuardado('Mías', { estado: 'Finalizada' });

    const lista = leerFiltrosGuardados();
    expect(lista).toHaveLength(2);
    expect(lista[0]).toMatchObject({ nombre: 'Mías', filtros: { estado: 'Finalizada' } });
    expect(lista[1]).toMatchObject({ nombre: 'Estancadas', filtros: { estancadas: 'true' } });
  });

  it('no guarda vistas sin nombre ni sin filtros', () => {
    expect(agregarFiltroGuardado('  ', { estado: 'Pendiente' })).toEqual([]);
    expect(agregarFiltroGuardado('Solo búsqueda', { q: 'Pedro' })).toEqual([]);
    expect(leerFiltrosGuardados()).toEqual([]);
  });

  it('ignora valores inválidos y contenido corrupto sin romper', () => {
    localStorage.setItem(
      CLAVE_FILTROS,
      JSON.stringify([
        { nombre: 'Vieja', filtros: { estado: 'Cerrada', familia: 'Operativo' }, creadoEn: '2026-01-01' },
        { nombre: 'Rota', filtros: { estado: 'Pendiente' } },
        { nombre: 'Sin filtros', filtros: { q: 'Pedro' }, creadoEn: '2026-01-01' },
        'no es una vista',
      ]),
    );
    const lista = leerFiltrosGuardados();
    expect(lista).toHaveLength(1);
    expect(lista[0]).toMatchObject({ nombre: 'Vieja', filtros: { familia: 'Operativo' } });

    localStorage.setItem(CLAVE_FILTROS, '{no-json');
    expect(leerFiltrosGuardados()).toEqual([]);
  });

  it('se limita a 10 vistas y elimina por nombre', () => {
    for (let i = 0; i < MAX_FILTROS + 2; i += 1) {
      agregarFiltroGuardado(`Vista ${i}`, { estado: 'Pendiente' });
    }
    const lista = leerFiltrosGuardados();
    expect(lista).toHaveLength(MAX_FILTROS);
    expect(lista[0].nombre).toBe(`Vista ${MAX_FILTROS + 1}`);

    eliminarFiltroGuardado(lista[0].nombre);
    expect(leerFiltrosGuardados()).toHaveLength(MAX_FILTROS - 1);
  });
});
