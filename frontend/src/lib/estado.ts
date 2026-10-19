// Estado de la app y su reducer (sin React): ver store.tsx.
import type { ApiDatos } from './api-client';
import { puede } from './permisos';
import type { Catalogos, Notificacion, PostulacionPublica, Solicitud, Usuario } from './types';

export interface State {
  carga: 'cargando' | 'listo' | 'error';
  /** Error de carga; vacío mientras todo va bien. */
  error: string;
  solicitudes: Solicitud[];
  postulaciones: PostulacionPublica[];
  catalogos: Catalogos;
  notifs: Notificacion[];
}

export type Action =
  | { type: 'CARGANDO' }
  | { type: 'CARGADO'; solicitudes: Solicitud[]; postulaciones: PostulacionPublica[]; catalogos: Catalogos; notifs: Notificacion[] }
  | { type: 'ERROR_CARGA'; error: string }
  | { type: 'SOLICITUD'; solicitud: Solicitud }
  | { type: 'QUITAR_SOLICITUD'; id: string }
  | { type: 'POSTULACION_DECIDIDA'; id: string }
  | { type: 'NOTIFS'; notifs: Notificacion[] }
  | { type: 'NOTIF_LEIDA'; id: string }
  | { type: 'NOTIFS_LEIDAS' };

export const CATALOGOS_VACIOS: Catalogos = {
  familias: [],
  reclutadores: [],
  ubicaciones: [],
  competencias: [],
  motivos: [],
  evaluadores: [],
};

export const estadoInicial: State = {
  carga: 'cargando',
  error: '',
  solicitudes: [],
  postulaciones: [],
  catalogos: CATALOGOS_VACIOS,
  notifs: [],
};

export function reducer(state: State, action: Action): State {
  switch (action.type) {
    case 'CARGANDO':
      return { ...state, carga: 'cargando', error: '' };
    case 'CARGADO':
      return {
        carga: 'listo',
        error: '',
        solicitudes: action.solicitudes,
        postulaciones: action.postulaciones,
        catalogos: action.catalogos,
        notifs: action.notifs,
      };
    case 'ERROR_CARGA':
      return { ...state, carga: 'error', error: action.error };
    case 'SOLICITUD': {
      const existe = state.solicitudes.some((s) => s.id === action.solicitud.id);
      return {
        ...state,
        solicitudes: existe
          ? state.solicitudes.map((s) => (s.id === action.solicitud.id ? action.solicitud : s))
          : [action.solicitud, ...state.solicitudes],
      };
    }
    case 'QUITAR_SOLICITUD':
      return { ...state, solicitudes: state.solicitudes.filter((s) => s.id !== action.id) };
    case 'POSTULACION_DECIDIDA':
      return { ...state, postulaciones: state.postulaciones.filter((p) => p.id !== action.id) };
    case 'NOTIFS':
      return { ...state, notifs: action.notifs };
    case 'NOTIF_LEIDA':
      return { ...state, notifs: state.notifs.map((n) => (n.id === action.id ? { ...n, leida: true } : n)) };
    case 'NOTIFS_LEIDAS':
      return { ...state, notifs: state.notifs.map((n) => ({ ...n, leida: true })) };
    default:
      return state;
  }
}

/** Carga inicial: solo lo que el rol puede consultar. */
export async function cargarTodo(api: ApiDatos, usuario: Usuario) {
  const [solicitudes, postulaciones, catalogos, notifs] = await Promise.all([
    api.todasLasSolicitudes(),
    puede(usuario, 'postulacion:aceptar') ? api.fetchPostulaciones() : Promise.resolve([]),
    api.fetchCatalogos(),
    api.listarNotificaciones(),
  ]);
  return { solicitudes, postulaciones, catalogos, notifs };
}
