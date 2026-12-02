// Plantillas de correo editables. Las claves coinciden con las plantillas
// automáticas de notificaciones; si no hay override, se usa el texto del código.
export const PLANTILLAS_EDITABLES = [
  {
    clave: 'postulacion_recibida',
    nombre: 'Postulación recibida',
    variables: ['nombre', 'cargo', 'codigo'],
    ejemplo: 'Hola {{nombre}},\n\nRecibimos tu postulación para {{cargo}}.\nCódigo de referencia: {{codigo}}.',
  },
  {
    clave: 'postulacion_aceptada',
    nombre: 'Postulación aceptada',
    variables: ['nombre', 'cargo'],
    ejemplo: 'Hola {{nombre}},\n\nTu postulación para {{cargo}} avanzó en el proceso.',
  },
  {
    clave: 'postulacion_rechazada',
    nombre: 'Postulación rechazada',
    variables: ['nombre', 'cargo', 'motivo'],
    ejemplo: 'Hola {{nombre}},\n\nGracias por postular a {{cargo}}. En esta ocasión no continuaremos.\nMotivo: {{motivo}}',
  },
  {
    clave: 'proceso_cerrado',
    nombre: 'Resultado del proceso',
    variables: ['nombre', 'cargo', 'resultado', 'motivo'],
    ejemplo: 'Hola {{nombre}},\n\nEl proceso para {{cargo}} finalizó. Resultado: {{resultado}}.\nMotivo: {{motivo}}',
  },
  {
    clave: 'solicitud_creada',
    nombre: 'Solicitud creada',
    variables: ['nombre', 'cargo', 'responsable'],
    ejemplo: 'Hola {{nombre}},\n\nSe creó un proceso de evaluación para {{cargo}}.\nResponsable: {{responsable}}',
  },
  {
    clave: 'solicitud_asignada',
    nombre: 'Solicitud asignada',
    variables: ['responsable', 'cargo'],
    ejemplo: 'Hola {{responsable}},\n\nTienes una evaluación asignada para {{cargo}}.',
  },
  {
    clave: 'entrevista_agendada',
    nombre: 'Entrevista agendada',
    variables: ['nombre', 'cargo', 'fecha', 'hora', 'enlace', 'responsable'],
    ejemplo: 'Hola {{nombre}},\n\nTu entrevista para {{cargo}} quedó agendada para {{fecha}} a las {{hora}}.\nEnlace: {{enlace}}',
  },
  {
    clave: 'informe_enviado',
    nombre: 'Informe enviado',
    variables: ['nombre', 'cargo'],
    ejemplo: 'Hola {{nombre}},\n\nEl informe del proceso para {{cargo}} fue enviado a la jefatura.',
  },
  {
    clave: 'solicitud_datos',
    nombre: 'Solicitud de antecedentes',
    variables: ['nombre', 'cargo', 'detalle', 'documentos'],
    ejemplo: 'Hola {{nombre}},\n\nNecesitamos más antecedentes para {{cargo}}.\n{{detalle}}',
  },
  {
    clave: 'aviso_interno',
    nombre: 'Aviso interno',
    variables: ['asunto', 'mensaje'],
    ejemplo: '{{asunto}}\n\n{{mensaje}}',
  },
  {
    clave: 'mensaje_candidato',
    nombre: 'Mensaje al postulante',
    variables: ['nombre', 'cargo', 'asunto', 'mensaje'],
    ejemplo: 'Hola {{nombre}},\n\n{{mensaje}}\n\nQuedamos atentos.',
  },
] as const;

export type ClavePlantillaEditable = (typeof PLANTILLAS_EDITABLES)[number]['clave'];

export interface PlantillaMensajeEditada {
  clave: string;
  asunto: string;
  cuerpo: string;
  actualizadoEn: string;
  actualizadoPor: string | null;
}

export interface PlantillaMensajeVista extends PlantillaMensajeEditada {
  nombre: string;
  variables: readonly string[];
  ejemplo: string;
  personalizada: boolean;
}

export function esPlantillaEditable(clave: string): clave is ClavePlantillaEditable {
  return PLANTILLAS_EDITABLES.some((p) => p.clave === clave);
}
