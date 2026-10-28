import type { CATEGORIAS, ESTADOS, FAMILIAS_CARGO, ORIGENES, RECLUTADORES, UBICACIONES } from './constants';

export type Reclutador = (typeof RECLUTADORES)[number];
export type FamiliaCargo = (typeof FAMILIAS_CARGO)[number];
export type Ubicacion = (typeof UBICACIONES)[number];
export type Origen = (typeof ORIGENES)[number];
export type Estado = (typeof ESTADOS)[number];
export type Categoria = (typeof CATEGORIAS)[number];

// Lo que el Analista completa en el formulario (los 12 campos del Forms).
export interface SolicitudInput {
  reclutador: Reclutador | '';
  candidato: string;
  origen: Origen | '';
  familia: FamiliaCargo | '';
  cargo: string;
  ubicacion: Ubicacion | '';
  requiereReferencias: boolean;
  ceco: string;
  cv: File | null;
  descriptor: File | null;
  aspectos: string;
  esReferido: boolean;
}

// Una solicitud guardada: fila del antiguo Excel de control.
export interface Solicitud {
  id: string;
  creadaEn: string; // ISO
  reclutador: Reclutador;
  candidato: string;
  origen: Origen;
  familia: FamiliaCargo;
  cargo: string;
  ubicacion: Ubicacion;
  requiereReferencias: boolean;
  ceco: string;
  cvNombre: string;
  descriptorNombre: string;
  aspectos: string;
  esReferido: boolean;
  estado: Estado;
  fechaEntrevista: string | null; // YYYY-MM-DD
  fechaEnvio: string | null; // YYYY-MM-DD
  categoria: Categoria | null;
  carpeta: string | null; // ruta en el bucket `documentos`
}

export type TipoDocumento = 'cv' | 'descriptor' | 'informe' | 'pauta';

export interface Documento {
  id: string;
  solicitudId: string;
  tipo: TipoDocumento;
  ruta: string;
  nombre: string;
  bytes: number | null;
  creadoEn: string;
}

export interface ArchivosSolicitud {
  cv?: File | null;
  descriptor?: File | null;
}

export type SolicitudCambios = Partial<Pick<Solicitud, 'estado' | 'fechaEntrevista' | 'fechaEnvio' | 'categoria' | 'carpeta'>>;

export interface Filtros {
  texto: string;
  estado: Estado | '';
  familia: FamiliaCargo | '';
}
