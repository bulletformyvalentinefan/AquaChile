// Llamadas a /api/evaluaciones (RF09).
import type { Evaluacion, FormularioEvaluacion } from '../lib/types';
import { pedir, query } from './cliente';

function aCuerpo(d: FormularioEvaluacion) {
  return {
    fechaEvaluacion: d.fechaEvaluacion || undefined,
    resultado: d.resultado,
    observaciones: d.observaciones.trim(),
    competencias: d.competencias,
    estado: d.estado,
  };
}

export const apiEvaluaciones = {
  listarPorSolicitud: (solicitudId: string) => pedir<Evaluacion[]>(`/api/evaluaciones${query({ solicitudId })}`),
  crear: (datos: FormularioEvaluacion & { solicitudId: string }) =>
    pedir<Evaluacion>('/api/evaluaciones', { method: 'POST', body: JSON.stringify({ ...aCuerpo(datos), solicitudId: datos.solicitudId }) }),
  actualizar: (id: string, datos: FormularioEvaluacion) =>
    pedir<Evaluacion>(`/api/evaluaciones/${id}`, { method: 'PUT', body: JSON.stringify(aCuerpo(datos)) }),
};
