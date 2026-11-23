// Conversaciones persistidas del asistente interno.
export const CONTEXTOS_CONVERSACION = ['solicitud', 'candidato', 'general'] as const;
export type ContextoConversacionTipo = (typeof CONTEXTOS_CONVERSACION)[number];

export interface Conversacion {
  id: string;
  usuarioId: string;
  titulo: string;
  contextoTipo: ContextoConversacionTipo;
  contextoId: string | null;
  creadoEn: string;
  actualizadoEn: string;
  archivadaEn: string | null;
  ultimoMensaje: string | null;
  ultimoRol: 'usuario' | 'asistente' | null;
}

export interface MensajeConversacion {
  id: string;
  conversacionId: string;
  rol: 'usuario' | 'asistente';
  texto: string;
  aviso: string | null;
  modelo: string | null;
  creadoEn: string;
}

export interface ContextoPublico {
  tipo: ContextoConversacionTipo;
  id: string | null;
  etiqueta: string;
  detalles: { etiqueta: string; valor: string }[];
  archivos: string[];
}
