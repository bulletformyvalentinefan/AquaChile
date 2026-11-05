// Documentos de una solicitud (CV, entrevista e informe).
export const TIPOS_DOCUMENTO = ['cv', 'entrevista', 'informe'] as const;
export type TipoDocumento = (typeof TIPOS_DOCUMENTO)[number];

export interface Documento {
  id: string;
  solicitudId: string;
  tipo: TipoDocumento;
  nombreOriginal: string;
  mime: string;
  bytes: number;
  url: string | null;
  creadoEn: string;
}

export interface DocumentoConContenido extends Documento {
  contenido: Buffer | null;
  textoExtraido: string | null;
}

export interface TextoDocumento {
  tipo: TipoDocumento;
  textoExtraido: string | null;
}
