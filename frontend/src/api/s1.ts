import type {
  CatalogosS1,
  EstadoRequisicion,
  NuevaRequisicion,
  PerfilCargo,
  Requisicion,
} from '../lib/types';
import { pedir, query } from './cliente';

export const apiS1 = {
  catalogos: () => pedir<CatalogosS1>('/api/catalogos'),

  perfiles: {
    listar: (cargoId?: string) => pedir<PerfilCargo[]>(`/api/perfiles${query({ cargoId })}`),
    crear: (datos: {
      cargo: string;
      familia: string;
      descripcion: string;
      competencias: string[];
      tests: string[];
      preguntas: string[];
    }) => pedir<PerfilCargo>('/api/perfiles', { method: 'POST', body: JSON.stringify(datos) }),
    aprobar: (id: string) => pedir<PerfilCargo>(`/api/perfiles/${id}/aprobar`, { method: 'POST' }),
  },

  requisiciones: {
    listar: (filtros: { q?: string; estado?: EstadoRequisicion | ''; limit?: number; offset?: number } = {}) =>
      pedir<Requisicion[]>(`/api/requisiciones${query({ ...filtros, estado: filtros.estado || undefined })}`),
    obtener: (id: string) => pedir<Requisicion>(`/api/requisiciones/${id}`),
    crear: (datos: NuevaRequisicion) =>
      pedir<Requisicion>('/api/requisiciones', { method: 'POST', body: JSON.stringify(datos) }),
    actualizar: (id: string, datos: NuevaRequisicion) =>
      pedir<Requisicion>(`/api/requisiciones/${id}`, { method: 'PUT', body: JSON.stringify(datos) }),
    accion: (id: string, accion: 'enviar' | 'aprobar' | 'rechazar' | 'publicar' | 'cerrar' | 'cancelar', comentario = '') =>
      pedir<Requisicion>(`/api/requisiciones/${id}/${accion}`, {
        method: 'POST',
        body: JSON.stringify({ comentario }),
      }),
  },
};

export const apiEmpleos = {
  listar: (filtros: { q?: string; familia?: string } = {}) =>
    pedir<Requisicion[]>(`/api/public/empleos${query({ ...filtros, familia: filtros.familia || undefined })}`),
  obtener: (id: string) => pedir<Requisicion>(`/api/public/empleos/${id}`),
};
