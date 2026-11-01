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

export interface ContextoAsistente {
  solicitudId?: string;
  candidatoId?: string;
  etiqueta?: string;
}
