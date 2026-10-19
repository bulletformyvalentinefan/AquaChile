// Tipos centrales — espejo de ERS §6 (resumen lógico).
// Fuente canónica: docs/ERS.md. Sin PII real, todo fixture.

export type Rol = 'analista' | 'evaluador' | 'jefatura' | 'admin';
export type Origen = 'EXTERNO' | 'INTERNO';
export type EstadoPostulacion = 'PENDIENTE' | 'ACEPTADA' | 'RECHAZADA' | 'EXPIRADA';
export type EstadoFlujo =
  | 'Evaluación Recibida'
  | 'Entrevista Agendada'
  | 'Entrevista Realizada'
  | 'Informe enviado';
export type Categoria = 'Recomendado' | 'Recomendado con observaciones' | 'No recomendado' | '';

export interface PostulacionPublica {
  id: string; // UUID de negocio; nunca number
  nombreCompleto: string;
  correoHash: string;
  cargoInteres: string;
  familiaCargo: string;
  cvRef: string | null;
  estado: EstadoPostulacion;
  motivoRechazo: string;
  ipHash: string;
  createdAt: string; // ISO UTC
  expiresAt: string; // ISO UTC
  decidedBy: string;
  decidedAt: string;
}

export interface Solicitud {
  id: string; // UUID de negocio; nunca number
  nombre: string;
  reclutador: string;
  analista: string;
  origen: Origen;
  familia: string;
  cargo: string;
  ubicacion: string;
  requiereRef: 'SÍ' | 'NO';
  ceco: string;
  cv: string;
  descriptor: string;
  aspectos: string;
  referido: 'SÍ' | 'NO' | '';
  mes: string;
  fechaSol: string;
  fechaEntrev: string;
  fechaEnvio: string;
  categoria: Categoria;
  ajuste: 'ALTO' | 'MEDIO' | 'BAJO' | '';
  estado: EstadoFlujo;
  notas: string;
  scores: number[];
  evidencia: string;
  sintesis: string;
  fortalezas: string;
  brechas: string;
}

export interface Evento {
  t: string;
  texto: string;
}
