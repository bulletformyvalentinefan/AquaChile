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

export type ContextoConversacionTipo = 'solicitud' | 'candidato' | 'general' | 'postulaciones';
export type TipoMensaje = 'texto' | 'herramienta' | 'propuesta' | 'resultado' | 'error';

export interface TrazaHerramienta {
  nombre: string;
  estado: 'ok' | 'error';
  resumen: string;
}

export interface ResultadoHerramienta {
  nombre: string;
  resultado: Record<string, unknown>;
}

export interface PropuestaAccion {
  accionId: string;
  herramienta: string;
  resumen: string;
  detalle: Record<string, unknown>;
  expiraEn: string;
}

export interface AccionAsistente {
  id: string;
  herramienta: string;
  resumen: string;
  estado: 'propuesta' | 'cancelada' | 'ejecutada' | 'error' | 'expirada';
  argumentos: Record<string, unknown>;
  resultado: Record<string, unknown> | null;
  expiraEn: string;
}

export interface IdentidadAsistente {
  id: string;
  nombre: string;
  correo: string;
  rol: string;
  alcance: string;
  herramientas: string[];
}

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
  tipo: TipoMensaje;
  metadata: Record<string, unknown>;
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
  acciones?: AccionAsistente[];
}

export interface ConversacionPreview {
  conversacion: Conversacion | null;
  mensajes: MensajeConversacion[];
  contexto: ContextoConversacion;
  acciones?: AccionAsistente[];
}

export interface RespuestaMensaje extends RespuestaAsistente {
  mensajeUsuario: MensajeConversacion;
  mensajeAsistente: MensajeConversacion;
  herramientas?: TrazaHerramienta[];
  sugerencias?: string[];
  propuesta?: PropuestaAccion;
}

export interface RespuestaAccion {
  accion: AccionAsistente;
  resultado: Record<string, unknown>;
  mensajeAsistente: MensajeConversacion | null;
}
