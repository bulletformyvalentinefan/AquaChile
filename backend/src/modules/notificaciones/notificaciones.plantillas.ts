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
  detalle?: string;
  resultado?: string;
  documentos?: string[];
  asunto?: string;
  mensaje?: string;
  correo?: string;
}

function interpolar(texto: string, datos: DatosPlantilla): string {
  return texto.replace(/\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g, (_todo, clave: string) => {
    const valor = (datos as Record<string, unknown>)[clave];
    if (Array.isArray(valor)) return valor.join(', ');
    return valor === undefined || valor === null ? '' : String(valor);
  });
}

export function construirMensaje(
  plantilla: PlantillaMensaje,
  datos: DatosPlantilla,
  personalizada?: { asunto: string; cuerpo: string } | null,
): { asunto: string; cuerpo: string } {
  if (personalizada) {
    return {
      asunto: interpolar(personalizada.asunto, datos),
      cuerpo: interpolar(personalizada.cuerpo, datos),
    };
  }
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
          `Recibimos tu postulación para ${cargo}.`,
          datos.codigo ? `Código de referencia: ${datos.codigo}` : '',
          '',
          'Te contactaremos si tu perfil avanza en el proceso.',
        ].filter(Boolean).join('\n'),
      };
    case 'postulacion_aceptada':
      return {
        asunto: `Tu postulación para ${cargo} avanzó`,
        cuerpo: [
          `Hola ${nombre},`,
          '',
          `Tu postulación para ${cargo} avanzó a la etapa de evaluación.`,
          enlace,
          '',
          'El equipo de reclutamiento se pondrá en contacto contigo para continuar.',
        ].filter(Boolean).join('\n'),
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
          'Te deseamos éxito en tu búsqueda.',
        ].filter(Boolean).join('\n'),
      };
    case 'proceso_cerrado': {
      const positivo = datos.resultado === 'Contratado';
      return {
        asunto: positivo
          ? `Felicitaciones por tu proceso para ${cargo}`
          : `Resultado de tu proceso para ${cargo}`,
        cuerpo: [
          `Hola ${nombre},`,
          '',
          positivo
            ? `El proceso para ${cargo} finalizó con una contratación. El equipo de reclutamiento se pondrá en contacto contigo con los siguientes pasos.`
            : `El proceso para ${cargo} finalizó. En esta ocasión no continuaremos.`,
          !positivo && datos.motivo ? `Motivo: ${datos.motivo}` : '',
          '',
          positivo
            ? '¡Bienvenido/a al equipo!'
            : 'Gracias por tu tiempo y por participar en el proceso.',
        ].filter(Boolean).join('\n'),
      };
    }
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
    case 'entrevista_reagendada':
      return {
        asunto: `Entrevista reprogramada para ${cargo}`,
        cuerpo: [
          `Hola ${nombre},`,
          '',
          `Tu entrevista para ${cargo} cambió de fecha. La nueva cita es el ${fechaHora || 'la fecha coordinada'}.`,
          enlace,
          '',
          'Adjuntamos la invitación actualizada. Si no puedes asistir, responde a este correo.',
        ].filter(Boolean).join('\n'),
      };
    case 'entrevista_cancelada':
      return {
        asunto: `Entrevista cancelada para ${cargo}`,
        cuerpo: [
          `Hola ${nombre},`,
          '',
          `La entrevista para ${cargo} del ${fechaHora || 'la fecha coordinada'} fue cancelada.`,
          '',
          'El equipo de reclutamiento te contactará para coordinar una nueva fecha.',
        ].filter(Boolean).join('\n'),
      };
    case 'recordatorio_entrevista':
      return {
        asunto: `Recordatorio: entrevista mañana para ${cargo}`,
        cuerpo: [
          `Hola ${nombre},`,
          '',
          `Te recordamos tu entrevista para ${cargo} el ${fechaHora || 'día de mañana'}.`,
          enlace,
          '',
          'Conéctate unos minutos antes con el enlace.',
        ].filter(Boolean).join('\n'),
      };
    case 'informacion_adicional':
      return {
        asunto: `Necesitamos más antecedentes para ${cargo}`,
        cuerpo: [
          `Hola ${nombre},`,
          '',
          `Para continuar con tu postulación a ${cargo} necesitamos más información.`,
          datos.detalle ? `\n${datos.detalle}` : '',
          ...(datos.documentos?.length
            ? ['', 'Documentos requeridos:', ...datos.documentos.map((documento) => `- ${documento}`)]
            : []),
          '',
          'Responde a este correo adjuntando lo solicitado. Tu proceso queda en espera mientras tanto.',
        ].filter(Boolean).join('\n'),
      };
    case 'soporte_solicitud':
      return {
        asunto: `Soporte: ${datos.asunto || 'nueva solicitud'}`,
        cuerpo: [
          'Nuevo mensaje desde el formulario de soporte.',
          '',
          `Nombre: ${nombre}`,
          `Correo: ${datos.correo ?? 'sin correo'}`,
          `Asunto: ${datos.asunto ?? 'sin asunto'}`,
          '',
          datos.mensaje ?? '',
          '',
          'Responde a este correo para contactar a la persona.',
        ].filter(Boolean).join('\n'),
      };
    case 'soporte_recibido':
      return {
        asunto: `Recibimos tu mensaje: ${datos.asunto || 'soporte'}`,
        cuerpo: [
          `Hola ${nombre},`,
          '',
          'Recibimos tu mensaje. El equipo de reclutamiento te responderá a este mismo correo.',
          '',
          'Si necesitas agregar algo, responde a este correo.',
        ].join('\n'),
      };
    case 'alerta_correos':
      return {
        asunto: `Correos con error: ${datos.codigo ?? 'varios'}`,
        cuerpo: [
          `Hay ${datos.codigo ?? 'varios'} mensajes en error en la cola de correo.`,
          '',
          datos.detalle ?? '',
          '',
          'Revisa /api/notificaciones?estado=error para verlos y reenviarlos.',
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
    case 'aviso_interno':
      return {
        asunto: datos.asunto || 'Aviso de la consola',
        cuerpo: datos.mensaje ?? '',
      };
    case 'mensaje_candidato':
      return {
        asunto: datos.asunto || `Mensaje sobre tu postulación a ${cargo}`,
        cuerpo: [
          `Hola ${nombre},`,
          '',
          datos.mensaje ?? '',
          '',
          'Quedamos atentos. Puedes responder a este correo.',
        ].join('\n'),
      };
  }
}
