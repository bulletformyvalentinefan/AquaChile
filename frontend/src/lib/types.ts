import type { ESTADOS_SOLICITUD, FAMILIAS_CARGO, ROLES } from './catalogos';

export type FamiliaCargo = (typeof FAMILIAS_CARGO)[number];
export type EstadoSolicitud = (typeof ESTADOS_SOLICITUD)[number];
export type Rol = (typeof ROLES)[number];

export interface Usuario {
  id: string;
  nombre: string;
  correo: string;
  rol: Rol;
}

export interface Candidato {
  id: string;
  nombre: string;
  correo: string;
  telefono: string;
  cargo: string;
  familia: FamiliaCargo;
  creadoEn: string;
  actualizadoEn: string;
}

export interface NuevoCandidato {
  nombre: string;
  correo: string;
  telefono: string;
  cargo: string;
  familia: FamiliaCargo | '';
}

export interface Solicitud {
  id: string;
  candidatoId: string;
  candidatoNombre: string;
  cargo: string;
  familia: FamiliaCargo;
  fechaSolicitud: string; // YYYY-MM-DD
  estado: EstadoSolicitud;
  responsableId: string | null;
  responsableNombre: string | null;
  observaciones: string;
  creadoEn: string;
  actualizadoEn: string;
}

export interface NuevaSolicitud {
  candidatoId: string;
  cargo: string;
  familia: FamiliaCargo | '';
  fechaSolicitud: string;
  responsableId: string;
  observaciones: string;
}

export interface FiltrosSolicitud {
  q?: string;
  estado?: EstadoSolicitud | '';
  familia?: FamiliaCargo | '';
  responsableId?: string;
  desde?: string;
  hasta?: string;
}
