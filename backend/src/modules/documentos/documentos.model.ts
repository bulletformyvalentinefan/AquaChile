// Documentos de una solicitud (CV, entrevista e informe). El binario vive en
// SharePoint; Postgres guarda solo metadatos y el enlace.
export const TIPOS_DOCUMENTO = ['cv', 'entrevista', 'informe'] as const;
export type TipoDocumento = (typeof TIPOS_DOCUMENTO)[number];

export type ProveedorDocumento = 'base' | 'sharepoint';

export interface Documento {
  id: string;
  solicitudId: string;
  tipo: TipoDocumento;
  nombreOriginal: string;
  mime: string;
  bytes: number;
  url: string | null;
  proveedor: ProveedorDocumento;
  itemId: string | null;
  creadoEn: string;
}

export interface TextoDocumento {
  tipo: TipoDocumento;
  textoExtraido: string | null;
}

// CV subido desde el portal público antes de que exista la solicitud.
export interface CvPublico {
  nombre: string;
  mime: string;
  bytes: number;
  url: string;
  itemId: string | null;
  textoExtraido: string | null;
}
