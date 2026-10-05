// Catálogos canónicos — ÚNICA fuente. Corrige divergencia detectada:
// ERS §4.3 + CONTEXTO §1 mandan estos 5 reclutadores y 14 familias.
// El prototipo index.html usaba 6 nombres inventados (SOFÍA LEÓN…); se eliminan.

export const FAMILIAS_14 = [
  'OPERATIVO',
  'OPERATIVO CALIFICADO',
  'OPERATIVO CALIFICADO AM',
  'ADMINISTRATIVO',
  'TÉCNICO B C',
  'TÉCNICO A',
  'PROFESIONAL B C',
  'PROFESIONAL A',
  'PROFESIONAL B',
  'SUPERVISOR A',
  'JEFATURA',
  'SUBGERENTE',
  'GERENTE',
  'GERENTE DE UNIDAD',
] as const;

export const RECLUTADORES_5 = [
  'Belén del Río',
  'Camila Muñoz',
  'Carolina Hott',
  'Cristóbal Bunster',
  'Daniela Machuca',
] as const;

export const ANALISTAS = [
  'Valentina Paredes',
  'Diego Fuentes',
  'Fernanda Soto',
  'Martín Bravo',
] as const;

export const UBICACIONES = [
  'OFICINA CENTRAL',
  'PLANTA MAGALLANES',
  'PLANTA CALBUCO',
  'PLANTA PUERTO NATALES',
] as const;

export const ESTADOS_FLUJO = [
  'Evaluación Recibida',
  'Entrevista Agendada',
  'Entrevista Realizada',
  'Informe enviado',
] as const;

export const CATEGORIAS = [
  'Recomendado',
  'Recomendado con observaciones',
  'No recomendado',
] as const;

export const COMPETENCIAS_5 = [
  'Adaptación',
  'Comunicación',
  'Trabajo en equipo',
  'Responsabilidad',
  'Ajuste técnico',
] as const;

export const MOTIVOS_RECHAZO = [
  'Perfil no calza con cargo',
  'CV ilegible o incompleto',
  'Duplicada',
  'Fuera de plazo',
] as const;

// Métricas réplica PowerBI (755 evaluados, timing 2 días) — ERS RF-MET-01
export const METRICAS_755 = {
  total: 755,
  recomendado: 508,
  conObservaciones: 133,
  noRecomendado: 114,
  timingDias: 2,
  meses: ['mar 26', 'abr 26', 'may 26', 'jun 26', 'jul 26', 'ago 26'],
  mensuales: [90, 120, 150, 200, 110, 85],
} as const;
