import type { Candidato, NuevoCandidato } from '../lib/types';
import { normalizarTelefono } from '../lib/validaciones';
import { pedir, query } from './cliente';

// Convierte el formulario al formato de la API (sin espacios sobrantes).
function aCuerpo(d: NuevoCandidato) {
  return {
    nombre: d.nombre.trim(),
    correo: d.correo.trim().toLowerCase(),
    telefono: normalizarTelefono(d.telefono),
    cargo: d.cargo.trim(),
    familia: d.familia,
    tags: d.tags.map((t) => t.trim().toLowerCase()).filter(Boolean),
  };
}

export const apiCandidatos = {
  listar: (q = '', paginacion: { limit?: number; offset?: number; tag?: string } = {}) =>
    pedir<Candidato[]>(`/api/candidatos${query({ q, ...paginacion })}`),
  obtener: (id: string) => pedir<Candidato>(`/api/candidatos/${id}`),
  crear: (datos: NuevoCandidato) => pedir<Candidato>('/api/candidatos', { method: 'POST', body: JSON.stringify(aCuerpo(datos)) }),
  actualizar: (id: string, datos: NuevoCandidato) =>
    pedir<Candidato>(`/api/candidatos/${id}`, { method: 'PUT', body: JSON.stringify(aCuerpo(datos)) }),
};
