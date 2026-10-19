// Store de la app con React Context + useReducer.
// Frontend nunca escribe estado directo (ERS §4.4): toda transición
// pasa por estas acciones, que además registran evento de auditoría.

import { useEffect, useReducer, type ReactNode } from 'react';
import { seedPostulaciones, seedSolicitudes } from './fixtures';
import { dataMode, fetchPostulaciones, fetchSolicitudes } from './api';
import { StoreCtx } from './useStore';
import type { Categoria, Evento, PostulacionPublica, Rol, Solicitud } from './types';

export interface Notif {
  id: number;
  texto: string;
  para: Rol | 'todos';
  t: string;
  read: boolean;
}

export interface State {
  rol: Rol;
  solicitudes: Solicitud[];
  postulaciones: PostulacionPublica[];
  eventos: Evento[];
  notifs: Notif[];
  page: number;
  perPage: number;
  /** Error de carga de la API; vacío mientras todo va bien. */
  error: string | null;
}

export type Action =
  | { type: 'INIT_SOLICITUDES'; solicitudes: Solicitud[] }
  | { type: 'INIT_POSTULACIONES'; postulaciones: PostulacionPublica[] }
  | { type: 'SET_ROL'; rol: Rol }
  | { type: 'ADD_SOLICITUD'; solicitud: Solicitud }
  | { type: 'UPDATE_SOLICITUD'; id: string; patch: Partial<Solicitud> }
  | { type: 'DELETE_SOLICITUD'; id: string }
  | { type: 'MOVED_PLANNER'; id: string; destino: string }
  | { type: 'APROBAR'; id: string; categoria: Categoria }
  | { type: 'TRIAR'; id: string; accion: 'ACEPTADA' | 'RECHAZADA'; motivo: string }
  | { type: 'EVENTO'; texto: string }
  | { type: 'NOTIF'; texto: string; para: Notif['para'] }
  | { type: 'READ_NOTIF'; id: number }
  | { type: 'SET_PAGE'; page: number }
  | { type: 'SET_PER_PAGE'; perPage: number }
  | { type: 'SET_ERROR'; error: string | null };

const ahora = () => new Date().toLocaleString('es-CL');
const hora = () => new Date().toLocaleTimeString('es-CL', { hour: '2-digit', minute: '2-digit' });
const hoy = () => new Date().toLocaleDateString('es-CL');

const initialState: State = {
  rol: 'admin',
  solicitudes: seedSolicitudes(),
  postulaciones: seedPostulaciones(),
  eventos: [],
  notifs: [],
  page: 0,
  perPage: 25,
  error: null,
};

function reducer(state: State, action: Action): State {
  switch (action.type) {
    case 'INIT_SOLICITUDES':
      return { ...state, solicitudes: action.solicitudes };
    case 'INIT_POSTULACIONES':
      return { ...state, postulaciones: action.postulaciones };
    case 'SET_ROL':
      return { ...state, rol: action.rol, page: 0 };
    case 'ADD_SOLICITUD':
      return {
        ...state,
        solicitudes: [action.solicitud, ...state.solicitudes],
        eventos: [
          { t: ahora(), texto: `Expediente #${action.solicitud.id} ${action.solicitud.nombre} creado (${action.solicitud.familia})` },
          ...state.eventos,
        ],
      };
    case 'UPDATE_SOLICITUD':
      return {
        ...state,
        solicitudes: state.solicitudes.map((s) => (s.id === action.id ? { ...s, ...action.patch } : s)),
      };
    case 'DELETE_SOLICITUD':
      return { ...state, solicitudes: state.solicitudes.filter((s) => s.id !== action.id) };
    case 'MOVED_PLANNER':
      return {
        ...state,
        solicitudes: state.solicitudes.map((s) =>
          s.id === action.id
            ? {
                ...s,
                estado: action.destino as Solicitud['estado'],
                fechaEnvio: action.destino === 'Informe enviado' && !s.fechaEnvio ? hoy() : s.fechaEnvio,
              }
            : s,
        ),
        eventos: [{ t: ahora(), texto: `#${action.id} movida en Planner → ${action.destino} (arrastre)` }, ...state.eventos],
      };
    case 'APROBAR':
      return {
        ...state,
        solicitudes: state.solicitudes.map((s) =>
          s.id === action.id
            ? { ...s, categoria: action.categoria, estado: 'Informe enviado', fechaEnvio: hoy() }
            : s,
        ),
        eventos: [{ t: ahora(), texto: `#${action.id} APROBADO → mail al analista + Planner` }, ...state.eventos],
      };
    case 'TRIAR':
      return {
        ...state,
        postulaciones: state.postulaciones.map((p) =>
          p.id === action.id ? { ...p, estado: action.accion, motivoRechazo: action.motivo } : p,
        ),
        eventos: [{ t: ahora(), texto: `Postulación #${action.id} → ${action.accion}` }, ...state.eventos],
      };
    case 'EVENTO':
      return { ...state, eventos: [{ t: ahora(), texto: action.texto }, ...state.eventos] };
    case 'NOTIF':
      return { ...state, notifs: [{ id: Date.now() + Math.random(), texto: action.texto, para: action.para, t: hora(), read: false }, ...state.notifs] };
    case 'READ_NOTIF':
      return { ...state, notifs: state.notifs.map((n) => (n.id === action.id ? { ...n, read: true } : n)) };
    case 'SET_PAGE':
      return { ...state, page: Math.max(0, action.page) };
    case 'SET_PER_PAGE':
      return { ...state, perPage: action.perPage, page: 0 };
    case 'SET_ERROR':
      return { ...state, error: action.error };
    default:
      return state;
  }
}

export function StoreProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(reducer, initialState);

  // Con VITE_DATA_MODE=api carga los datos reales desde la API Go. Si el
  // servidor falla, el error queda en el estado: no se vuelve a los fixtures
  // en silencio (REQ-QA-07, REQ-FE-02).
  useEffect(() => {
    if (dataMode !== 'api') return;
    Promise.allSettled([fetchSolicitudes(), fetchPostulaciones()]).then(([solicitudes, postulaciones]) => {
      if (solicitudes.status === 'fulfilled') {
        dispatch({ type: 'INIT_SOLICITUDES', solicitudes: solicitudes.value });
      }
      if (postulaciones.status === 'fulfilled') {
        dispatch({ type: 'INIT_POSTULACIONES', postulaciones: postulaciones.value });
      }
      const fallido = [solicitudes, postulaciones].find((resultado) => resultado.status === 'rejected');
      if (fallido && fallido.status === 'rejected') {
        const motivo = fallido.reason instanceof Error ? fallido.reason.message : String(fallido.reason);
        dispatch({ type: 'SET_ERROR', error: `No se pudieron cargar los datos: ${motivo}` });
      }
    });
  }, []);

  return <StoreCtx.Provider value={{ state, dispatch }}>{children}</StoreCtx.Provider>;
}
