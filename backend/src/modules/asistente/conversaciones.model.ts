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
}

