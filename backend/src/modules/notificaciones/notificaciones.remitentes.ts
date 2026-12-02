// Buzón de salida según el tipo de correo. El dominio de estos alias está
// autenticado en Brevo, así que no requieren buzones reales.
import type { PlantillaMensaje } from './notificaciones.model.js';

export function remitenteDe(plantilla: PlantillaMensaje): string {
  switch (plantilla) {
    case 'entrevista_agendada':
    case 'entrevista_reagendada':
    case 'entrevista_cancelada':
    case 'recordatorio_entrevista':
      return 'entrevistas';
    case 'informacion_adicional':
    case 'mensaje_candidato':
      return 'documentacion';
    case 'soporte_solicitud':
    case 'soporte_recibido':
      return 'soporte';
    case 'postulacion_recibida':
    case 'postulacion_aceptada':
    case 'postulacion_rechazada':
    case 'proceso_cerrado':
      return 'postulaciones';
    default:
      return 'no-responder';
  }
}
