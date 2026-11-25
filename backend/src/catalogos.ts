// Catálogos compartidos por los módulos.

export const FAMILIAS_CARGO = [
  'Operativo',
  'Operativo calificado',
  'Operativo calificado AM',
  'Administrativo',
  'Técnico B C',
  'Técnico A',
  'Profesional B C',
  'Profesional A',
  'Profesional B',
  'Supervisor A',
  'Jefatura',
  'Subgerente',
  'Gerente',
  'Gerente de unidad',
] as const;

export const ESTADOS_SOLICITUD = ['Pendiente', 'En proceso', 'Finalizada'] as const;
export type EstadoSolicitud = (typeof ESTADOS_SOLICITUD)[number];

export const RESULTADOS_PROCESO = ['Contratado', 'Rechazado', 'Desistió', 'Cerrado'] as const;
export type ResultadoProceso = (typeof RESULTADOS_PROCESO)[number];
export type FamiliaCargo = (typeof FAMILIAS_CARGO)[number];

export const ETAPAS_PLANNER = [
  'Evaluación Recibida',
  'Entrevista Agendada',
  'Entrevista Realizada',
  'Informe enviado',
] as const;
export type EtapaPlanner = (typeof ETAPAS_PLANNER)[number];

export const ROLES = ['admin', 'analista', 'evaluador', 'jefatura'] as const;
export type Rol = (typeof ROLES)[number];
