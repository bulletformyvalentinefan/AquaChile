// Catálogos del caso AquaChile (docs/CONTEXTO.md §1).

export const RECLUTADORES = [
  'Belén del Río',
  'Camila Muñoz',
  'Carolina Hott',
  'Cristóbal Bunster',
  'Daniela Machuca',
] as const;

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

export const UBICACIONES = [
  'Oficina central',
  'Planta Magallanes',
  'Planta Calbuco',
  'Planta Puerto Natales',
] as const;

export const ORIGENES = ['Externo', 'Interno'] as const;

// Las 4 columnas del Planner actual.
export const ESTADOS = [
  'Evaluación recibida',
  'Entrevista agendada',
  'Entrevista realizada',
  'Informe enviado',
] as const;

export const CATEGORIAS = [
  'Recomendado',
  'Recomendado con observaciones',
  'No recomendado',
] as const;
