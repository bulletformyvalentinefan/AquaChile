export type ModoAsistente = 'publico' | 'interno';

export interface MensajeAsistente {
  id: string;
  rol: 'usuario' | 'asistente';
  texto: string;
  aviso?: string;
}

export interface RespuestaAsistente {
  respuesta: string;
  modelo: string;
  aviso?: string;
  bloqueado?: boolean;
}

export interface DetalleContexto {
  etiqueta: string;
  valor: string;
}

export interface ContextoAsistente {
  tipo?: 'ficha' | 'carpeta';
  solicitudId?: string;
  candidatoId?: string;
  etiqueta?: string;
  detalles?: DetalleContexto[];
}

export type ContextoConversacionTipo = 'solicitud' | 'candidato' | 'general';

export interface Conversacion {
  id: string;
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

export interface ContextoConversacion {
  tipo: ContextoConversacionTipo;
  id: string | null;
  etiqueta: string;
  detalles: DetalleContexto[];
  archivos: string[];
}

export interface ConversacionDetalle {
  conversacion: Conversacion;
  mensajes: MensajeConversacion[];
  contexto: ContextoConversacion;
}

export interface ConversacionPreview {
  conversacion: Conversacion | null;
  mensajes: MensajeConversacion[];
  contexto: ContextoConversacion;
}

export interface RespuestaMensaje extends RespuestaAsistente {
  mensajeUsuario: MensajeConversacion;
  mensajeAsistente: MensajeConversacion;
}
