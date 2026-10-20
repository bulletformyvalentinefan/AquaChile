import { createContext, useContext, type Dispatch } from 'react';
import type { Action, State } from './store';

export interface StoreContextValue {
  state: State;
  dispatch: Dispatch<Action>;
}

export const StoreCtx = createContext<StoreContextValue | null>(null);

export function useStore(): StoreContextValue {
  const ctx = useContext(StoreCtx);
  if (!ctx) throw new Error('useStore fuera de StoreProvider');
  return ctx;
}
