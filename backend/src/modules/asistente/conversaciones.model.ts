// Conversaciones persistidas del asistente interno.
export const CONTEXTOS_CONVERSACION = ['solicitud', 'candidato', 'general', 'postulaciones'] as const;
export type ContextoConversacionTipo = (typeof CONTEXTOS_CONVERSACION)[number];

export const TIPOS_MENSAJE = ['texto', 'herramienta', 'propuesta', 'resultado', 'error'] as const;
export type TipoMensaje = (typeof TIPOS_MENSAJE)[number];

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
  tipo: TipoMensaje;
  metadata: Record<string, unknown>;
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
