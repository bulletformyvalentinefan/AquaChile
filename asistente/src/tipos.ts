// Contratos internos del asistente. El backend entrega un perfil estructurado;
// el pod sanitiza antes de construir el prompt del LLM.

export type ModoAsistente = 'publico' | 'interno';

export interface MensajeHistorial {
  rol: 'usuario' | 'asistente';
  texto: string;
}

export interface PerfilEntrada {
  candidatoNombre?: string | null;
  cargo?: string | null;
  familiaCargo?: string | null;
  estado?: string | null;
  responsable?: string | null;
  observaciones?: string | null;
  cvTexto?: string | null;
  documentos?: string | null;
}

export interface PerfilSeguro {
  cargo: string;
  familiaCargo: string;
  estado: string;
  responsable: string;
  observaciones: string;
  cv: string;
  documentos: string;
  descartado: string[];
  inyeccionDetectada: boolean;
}

export interface ChatPodRequest {
  modo: ModoAsistente;
  mensaje: string;
  historial?: MensajeHistorial[];
  perfil?: PerfilEntrada;
  sesion?: string;
}

export interface ChatPodResponse {
  respuesta: string;
  modelo: string;
  aviso?: string;
  bloqueado?: boolean;
}
