// Reglas de la carpeta del candidato (Etapa 1): ruta, nombres de archivo y validación.
import type { Documento, Solicitud, TipoDocumento } from './types';

export const TAMANO_MAXIMO = 5 * 1024 * 1024; // 5 MB
export const EXTENSIONES_DOCUMENTO = ['pdf', 'doc', 'docx'] as const;
export const TIPOS_DOCUMENTO: TipoDocumento[] = ['cv', 'descriptor', 'informe', 'pauta'];

export const ETIQUETA_DOCUMENTO: Record<TipoDocumento, string> = {
  cv: 'CV',
  descriptor: 'Descriptor de cargo',
  informe: 'Informe psicolaboral (Excel)',
  pauta: 'Pauta de entrevista (Word)',
};

const MIME: Record<string, string> = {
  pdf: 'application/pdf',
  doc: 'application/msword',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
};

export function extension(nombre: string): string {
  const i = nombre.lastIndexOf('.');
  return i > 0 ? nombre.slice(i + 1).toLowerCase() : '';
}

export function mimeDe(nombre: string): string {
  return MIME[extension(nombre)] ?? 'application/octet-stream';
}

// Supabase Storage no acepta tildes ni ñ en las rutas: se quitan y se deja
// solo letras, números, espacios, punto, guion y guion bajo.
export function segmento(texto: string): string {
  return texto
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^A-Za-z0-9 ._-]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 80);
}

// Patrón del caso: reclutador / mes / candidato - cargo
export function rutaCarpeta(s: Pick<Solicitud, 'reclutador' | 'creadaEn' | 'candidato' | 'cargo'>): string {
  return `${segmento(s.reclutador)}/${s.creadaEn.slice(0, 7)}/${segmento(s.candidato)} - ${segmento(s.cargo)}`;
}

export function nombreDocumento(tipo: TipoDocumento, nombreOriginal = ''): string {
  switch (tipo) {
    case 'cv':
      return `CV.${extension(nombreOriginal) || 'pdf'}`;
    case 'descriptor':
      return `Descriptor.${extension(nombreOriginal) || 'pdf'}`;
    case 'informe':
      return 'Informe psicolaboral.xlsx';
    case 'pauta':
      return 'Pauta de entrevista.docx';
  }
}

export function validarArchivo(archivo: File | null, etiqueta: string): string | undefined {
  if (!archivo) return `Adjunta el ${etiqueta}`;
  if (!(EXTENSIONES_DOCUMENTO as readonly string[]).includes(extension(archivo.name))) return `El ${etiqueta} debe ser PDF o Word`;
  if (archivo.size > TAMANO_MAXIMO) return `El ${etiqueta} no puede superar 5 MB`;
  if (archivo.size === 0) return `El ${etiqueta} está vacío`;
  return undefined;
}

export function documentosFaltantes(docs: Pick<Documento, 'tipo'>[]): TipoDocumento[] {
  const tiene = new Set(docs.map((d) => d.tipo));
  return TIPOS_DOCUMENTO.filter((t) => !tiene.has(t));
}

export function formatoBytes(bytes: number | null): string {
  if (bytes === null) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
