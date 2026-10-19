// Store de la app con React Context + useReducer.
//
// El estado es una copia de lo que confirmó el servidor: arranca vacío (sin
// fixtures en modo API), se llena con la carga inicial y solo cambia con la
// respuesta de una operación exitosa (ver acciones.ts). Si una operación
// falla, el estado no se toca y no hay toast de éxito (DEV-02).

import { useCallback, useEffect, useReducer, type ReactNode } from 'react';
import type { ApiDatos } from './api-client';
import { cargarTodo, estadoInicial, reducer } from './estado';
import { StoreCtx } from './useStore';
import type { Usuario } from './types';

interface Props {
  api: ApiDatos;
  usuario: Usuario;
  children: ReactNode;
}

export function StoreProvider({ api, usuario, children }: Props) {
  const [state, dispatch] = useReducer(reducer, estadoInicial);

  const recargar = useCallback(async () => {
    dispatch({ type: 'CARGANDO' });
    try {
      dispatch({ type: 'CARGADO', ...(await cargarTodo(api, usuario)) });
    } catch (error) {
      const motivo = error instanceof Error ? error.message : String(error);
      dispatch({ type: 'ERROR_CARGA', error: `No se pudieron cargar los datos: ${motivo}` });
    }
  }, [api, usuario]);

  useEffect(() => {
    void recargar();
  }, [recargar]);

  return <StoreCtx.Provider value={{ state, dispatch, api, usuario, recargar }}>{children}</StoreCtx.Provider>;
}
