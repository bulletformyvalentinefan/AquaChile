// Catálogos compartidos (deben coincidir con backend/src/catalogos.ts).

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

export const RESULTADOS_PROCESO = ['Contratado', 'Rechazado', 'Desistió', 'Cerrado'] as const;

export const ETAPAS_PLANNER = [
  'Evaluación Recibida',
  'Entrevista Agendada',
  'Entrevista Realizada',
  'Informe enviado',
] as const;

export const RESULTADOS_EVALUACION = ['Recomendado', 'Recomendado con observaciones', 'No recomendado'] as const;

export const ESTADOS_EVALUACION = ['Borrador', 'Completada'] as const;

export const ROLES = ['admin', 'analista', 'evaluador', 'jefatura'] as const;
