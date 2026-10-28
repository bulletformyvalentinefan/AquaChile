// Sección "Evaluación" dentro del detalle de una solicitud (RF09).
import type { Solicitud } from '../lib/types';
import { EnConstruccion } from './EnConstruccion';

// TODO: mostrar la evaluación de la solicitud y un formulario para registrarla
// (fecha de evaluación, resultado, observaciones y estado) usando api/evaluaciones.ts.
export function EvaluacionSeccion({ solicitud }: { solicitud: Solicitud }) {
  void solicitud;
  return <EnConstruccion titulo="Evaluación" />;
}
