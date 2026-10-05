// Store de la app con React Context + useReducer.
// Frontend nunca escribe estado directo (ERS §4.4): toda transición
// pasa por estas acciones, que además registran evento de auditoría.

import { createContext, useContext, useEffect, useReducer, type ReactNode } from 'react';
import { seedPostulaciones, seedSolicitudes } from './fixtures';
import { fetchPostulaciones, fetchSolicitudes } from './api';
import { dataMode } from './supabase';
import type { Categoria, Evento, PostulacionPublica, Rol, Solicitud } from './types';

export interface Notif {
  id: number;
  texto: string;
  para: Rol | 'todos';
  t: string;
  read: boolean;
}

interface State {
  rol: Rol;
  solicitudes: Solicitud[];
  postulaciones: PostulacionPublica[];
  eventos: Evento[];
  notifs: Notif[];
  page: number;
  perPage: number;
}

type Action =
  | { type: 'INIT_SOLICITUDES'; solicitudes: Solicitud[] }
  | { type: 'INIT_POSTULACIONES'; postulaciones: PostulacionPublica[] }
  | { type: 'SET_ROL'; rol: Rol }
  | { type: 'ADD_SOLICITUD'; solicitud: Solicitud }
  | { type: 'UPDATE_SOLICITUD'; id: number; patch: Partial<Solicitud> }
  | { type: 'DELETE_SOLICITUD'; id: number }
  | { type: 'MOVED_PLANNER'; id: number; destino: string }
  | { type: 'APROBAR'; id: number; categoria: Categoria }
  | { type: 'TRIAR'; id: number | string; accion: 'ACEPTADA' | 'RECHAZADA'; motivo: string }
  | { type: 'EVENTO'; texto: string }
  | { type: 'NOTIF'; texto: string; para: Notif['para'] }
  | { type: 'READ_NOTIF'; id: number }
  | { type: 'SET_PAGE'; page: number }
  | { type: 'SET_PER_PAGE'; perPage: number };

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
    default:
      return state;
  }
}

interface Ctx {
  state: State;
  dispatch: React.Dispatch<Action>;
}

const StoreCtx = createContext<Ctx | null>(null);

export function StoreProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(reducer, initialState);

  // Si VITE_DATA_MODE=supabase, carga datos reales; si falla, quedan fixtures.
  useEffect(() => {
    if (dataMode !== 'supabase') return;
    Promise.allSettled([fetchSolicitudes(), fetchPostulaciones()]).then(([s, p]) => {
      if (s.status === 'fulfilled') dispatch({ type: 'INIT_SOLICITUDES', solicitudes: s.value });
      if (p.status === 'fulfilled') dispatch({ type: 'INIT_POSTULACIONES', postulaciones: p.value });
    });
  }, []);

  return <StoreCtx.Provider value={{ state, dispatch }}>{children}</StoreCtx.Provider>;
}

export function useStore(): Ctx {
  const ctx = useContext(StoreCtx);
  if (!ctx) throw new Error('useStore fuera de StoreProvider');
  return ctx;
}
