import { createContext, useContext, useMemo, type Dispatch } from 'react';
import type { ApiDatos } from './api-client';
import { crearAcciones } from './acciones';
import type { Action, State } from './estado';
import type { Usuario } from './types';
import { useSesion } from './useSesion';

export interface StoreContextValue {
  state: State;
  dispatch: Dispatch<Action>;
  api: ApiDatos;
  usuario: Usuario;
  recargar: () => Promise<void>;
}

export const StoreCtx = createContext<StoreContextValue | null>(null);

export function useStore(): StoreContextValue {
  const ctx = useContext(StoreCtx);
  if (!ctx) throw new Error('useStore fuera de StoreProvider');
  return ctx;
}

/** Operaciones persistentes; si la sesión expiró, devuelve al ingreso. */
export function useAcciones() {
  const { api, dispatch } = useStore();
  const { salir } = useSesion();
  return useMemo(() => crearAcciones(api, dispatch, () => void salir()), [api, dispatch, salir]);
}
