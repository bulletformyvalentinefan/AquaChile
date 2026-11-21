// Plantillas de correo en texto plano. Se renderizan antes de entrar a la cola.
import type { PlantillaMensaje } from './notificaciones.model.js';

export interface DatosPlantilla {
  nombre?: string;
  cargo?: string;
  fecha?: string;
  hora?: string;
  enlace?: string | null;
  motivo?: string;
  responsable?: string;
  codigo?: string;
}

export function construirMensaje(
  plantilla: PlantillaMensaje,
  datos: DatosPlantilla,
): { asunto: string; cuerpo: string } {
  const nombre = datos.nombre ?? 'postulante';
  const cargo = datos.cargo ?? 'el cargo';
  const enlace = datos.enlace ? `\nEnlace: ${datos.enlace}` : '';
  const fechaHora = [datos.fecha, datos.hora].filter(Boolean).join(' a las ');

  switch (plantilla) {
    case 'postulacion_recibida':
      return {
        asunto: `Recibimos tu postulación para ${cargo}`,
        cuerpo: [
          `Hola ${nombre},`,
          '',
          `Recibimos tu postulación para ${cargo}. El equipo de reclutamiento revisará tus antecedentes.`,
          datos.codigo ? `Código de referencia: ${datos.codigo}` : '',
          '',
          'Este es un entorno de demostración con datos ficticios.',
        ].filter(Boolean).join('\n'),
      };
    case 'postulacion_aceptada':
      return {
        asunto: `Tu postulación para ${cargo} avanzó`,
        cuerpo: [
          `Hola ${nombre},`,
          '',
          `Tu postulación para ${cargo} fue aceptada y pasó a revisión del equipo.`,
          '',
          'Te contactaremos si necesitamos más antecedentes.',
        ].join('\n'),
      };
    case 'postulacion_rechazada':
      return {
        asunto: `Resultado de tu postulación para ${cargo}`,
        cuerpo: [
          `Hola ${nombre},`,
          '',
          `Gracias por postular a ${cargo}. En esta ocasión no continuaremos con tu proceso.`,
          datos.motivo ? `Motivo: ${datos.motivo}` : '',
          '',
          'Te deseamos éxito en tus próximos desafíos.',
        ].filter(Boolean).join('\n'),
      };
    case 'solicitud_creada':
      return {
        asunto: `Nuevo proceso de evaluación para ${cargo}`,
        cuerpo: [
          `Hola ${nombre},`,
          '',
          `Se creó un proceso de evaluación psicolaboral para ${cargo}.`,
          datos.responsable ? `Responsable: ${datos.responsable}.` : '',
        ].filter(Boolean).join('\n'),
      };
    case 'solicitud_asignada':
      return {
        asunto: `Tienes una evaluación asignada: ${cargo}`,
        cuerpo: [
          `Hola ${datos.responsable ?? 'evaluador'},`,
          '',
          `Se te asignó la evaluación de ${nombre} para ${cargo}.`,
          datos.fecha ? `Fecha de entrevista: ${fechaHora}.` : '',
        ].filter(Boolean).join('\n'),
      };
    case 'entrevista_agendada':
      return {
        asunto: `Entrevista agendada para ${cargo}`,
        cuerpo: [
          `Hola ${nombre},`,
          '',
          `Tu entrevista para ${cargo} quedó agendada para ${fechaHora || 'la fecha coordinada'}.`,
          enlace,
          '',
          'Si necesitas reprogramar, responde a este correo.',
        ].filter(Boolean).join('\n'),
      };
    case 'evaluacion_completada':
      return {
        asunto: `Evaluación completada para ${cargo}`,
        cuerpo: [
          `Hola ${nombre},`,
          '',
          `La evaluación de ${cargo} fue completada. El equipo continuará con el siguiente paso.`,
        ].join('\n'),
      };
    case 'informe_enviado':
      return {
        asunto: `Informe de selección para ${cargo}`,
        cuerpo: [
          `Hola ${nombre},`,
          '',
          `El informe de selección para ${cargo} fue enviado.`,
          datos.responsable ? `Quedó a cargo de ${datos.responsable}.` : '',
        ].filter(Boolean).join('\n'),
      };
  }
}
