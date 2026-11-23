// Contratos internos del asistente. El backend entrega un perfil estructurado;
// el pod sanitiza antes de construir el prompt del LLM.

export type ModoAsistente = 'publico' | 'interno' | 'agente';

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

export interface HerramientaAgente {
  nombre: string;
  descripcion: string;
  argumentos: string;
  requiereConfirmacion: boolean;
}

export interface IdentidadAgente {
  nombre: string;
  rol: string;
}

export interface ContextoAgente {
  tipo: string;
  id: string | null;
  etiqueta: string;
  detalles: { etiqueta: string; valor: string }[];
  archivos: string[];
}

export interface ChatPodRequest {
  modo: ModoAsistente;
  mensaje: string;
  historial?: MensajeHistorial[];
  perfil?: PerfilEntrada;
  sesion?: string;
  herramientas?: HerramientaAgente[];
  identidad?: IdentidadAgente;
  contexto?: ContextoAgente;
}

export interface ChatPodResponse {
  respuesta: string;
  modelo: string;
  aviso?: string;
  bloqueado?: boolean;
}
