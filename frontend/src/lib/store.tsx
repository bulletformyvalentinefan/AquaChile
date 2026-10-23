// Store de la app con React Context + useReducer.
// Las mutaciones, eventos y notificaciones locales son solo de demo.
// En modo real solo se cargan datos API y se ajusta el estado de la vista.

import { createContext, useContext, useEffect, useReducer, useState, type ReactNode } from 'react';
import { seedPostulaciones, seedSolicitudes } from './fixtures';
import type { Perfil } from './api-client';
import { StoreCtx } from './useStore';
import type { Categoria, Evento, PostulacionPublica, Rol, Solicitud } from './types';
import { aceptarPostulacion } from './logic';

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
  | { type: 'ACEPTAR_POSTULACION'; id: string; solicitudId: string; fecha: string }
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
  solicitudes: [],
  postulaciones: [],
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
        eventos: [{ t: ahora(), texto: `#${action.id} Aprobacion simulada (demo, sin envio de correo ni cambios en Planner real)` }, ...state.eventos],
      };
    case 'ACEPTAR_POSTULACION': {
      const post = state.postulaciones.find((p) => p.id === action.id);
      if (!post || post.estado !== 'PENDIENTE' || !['admin', 'analista'].includes(state.rol) || state.solicitudes.some((s) => s.id === action.solicitudId)) return state;
      const { postulacion, solicitud } = aceptarPostulacion(post, state.rol, action.fecha, action.solicitudId);
      // Una sola accion evita dejar la postulacion aceptada sin su expediente.
      return {
        ...state,
        postulaciones: state.postulaciones.map((p) => p.id === post.id ? postulacion : p),
        solicitudes: [solicitud, ...state.solicitudes],
        eventos: [{ t: ahora(), texto: `Demo: postulación #${post.id} aceptada, expediente #${solicitud.id} creado` }, ...state.eventos],
        notifs: [{ id: Date.now() + Math.random(), texto: `Demo: expediente creado para ${post.nombreCompleto}`, para: 'analista', t: hora(), read: false }, ...state.notifs],
      };
    }
    case 'TRIAR':
      if (action.accion !== 'RECHAZADA' || !action.motivo.trim() || !['admin', 'analista'].includes(state.rol) || !state.postulaciones.some((p) => p.id === action.id && p.estado === 'PENDIENTE')) return state;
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

const StoreStatus = createContext({ loading: false, retry: () => {} });
export const useStoreStatus = () => useContext(StoreStatus);

export function StoreProvider({ children, demo = false, perfil = null, loadSolicitudes, loadPostulaciones }: {
  children: ReactNode;
  demo?: boolean;
  perfil?: Perfil | null;
  loadSolicitudes?: (signal?: AbortSignal) => Promise<Solicitud[]>;
  loadPostulaciones?: (signal?: AbortSignal) => Promise<PostulacionPublica[]>;
}) {
  const [state, rawDispatch] = useReducer(reducer, { ...initialState, rol: perfil?.rol ?? (demo ? 'admin' : 'jefatura'), solicitudes: demo ? seedSolicitudes() : [], postulaciones: demo ? seedPostulaciones() : [] });
  const [attempt, setAttempt] = useState(0);
  const [loading, setLoading] = useState(!demo);
  const dispatch = (action: Action) => {
    if (!demo && !['INIT_SOLICITUDES', 'INIT_POSTULACIONES', 'SET_PAGE', 'SET_PER_PAGE', 'SET_ERROR'].includes(action.type)) return;
    rawDispatch(action);
  };

  // Cada carga pertenece al perfil actual; las respuestas anteriores se ignoran.
  useEffect(() => {
    if (demo) return;
    let active = true;
    const controller = new AbortController();
    rawDispatch({ type: 'INIT_SOLICITUDES', solicitudes: [] });
    rawDispatch({ type: 'INIT_POSTULACIONES', postulaciones: [] });
    rawDispatch({ type: 'SET_ERROR', error: null });
    setLoading(true);
    const puedeTriar = perfil?.permisos.includes('postulacion:aceptar') || perfil?.permisos.includes('postulacion:rechazar');
    const puedeLeer = perfil?.permisos.includes('solicitud:ver_propias') || perfil?.permisos.includes('solicitud:ver_todas');
    Promise.allSettled([
      puedeLeer && loadSolicitudes ? loadSolicitudes(controller.signal) : Promise.resolve([]),
      puedeTriar && loadPostulaciones ? loadPostulaciones(controller.signal) : Promise.resolve([]),
    ]).then(([solicitudes, postulaciones]) => {
      if (!active) return;
      setLoading(false);
      if (solicitudes.status === 'fulfilled') {
        rawDispatch({ type: 'INIT_SOLICITUDES', solicitudes: solicitudes.value });
      }
      if (postulaciones.status === 'fulfilled') {
        rawDispatch({ type: 'INIT_POSTULACIONES', postulaciones: postulaciones.value });
      }
      const fallido = [solicitudes, postulaciones].find((resultado) => resultado.status === 'rejected');
      if (fallido && fallido.status === 'rejected') {
        const motivo = fallido.reason instanceof Error ? fallido.reason.message : String(fallido.reason);
        rawDispatch({ type: 'SET_ERROR', error: `No se pudieron cargar los datos: ${motivo}` });
      }
    });
    return () => { active = false; controller.abort(); };
  }, [demo, perfil, loadSolicitudes, loadPostulaciones, attempt]);

  return <StoreStatus.Provider value={{ loading, retry: () => setAttempt((n) => n + 1) }}><StoreCtx.Provider value={{ state, dispatch }}>{children}</StoreCtx.Provider></StoreStatus.Provider>;
}
