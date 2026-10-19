// Contexto y hook de la sesión, separados del provider para Fast Refresh.
import { createContext, useContext } from 'react';
import type { ApiDatos } from './api-client';
import { ErrorApi } from './backend';
import type { Rol, Usuario } from './types';

export type EstadoSesion = 'cargando' | 'anonimo' | 'autenticado' | 'error';

export interface SesionValue {
  estado: EstadoSesion;
  usuario: Usuario | null;
  /** Mensaje para la pantalla de ingreso (sesión expirada, sin perfil…). */
  mensaje: string;
  /** "demo" permite elegir rol; "api" exige credenciales reales. */
  modo: 'api' | 'demo';
  /** Capa de datos de la app (inyectable en pruebas). */
  api: ApiDatos;
  ingresar(email: string, password: string): Promise<void>;
  ingresarDemo(rol: Rol): void;
  salir(): Promise<void>;
  reintentar(): void;
}

export const SesionCtx = createContext<SesionValue | null>(null);

export function useSesion(): SesionValue {
  const ctx = useContext(SesionCtx);
  if (!ctx) throw new Error('useSesion fuera de SesionProvider');
  return ctx;
}

/** Mensajes de error que se muestran en la pantalla de ingreso. */
export function mensajeDeSesion(error: unknown): { estado: EstadoSesion; mensaje: string; cerrar: boolean } {
  if (error instanceof ErrorApi) {
    if (error.status === 401) return { estado: 'anonimo', mensaje: 'Tu sesión expiró. Vuelve a ingresar.', cerrar: true };
    if (error.code === 'SIN_PERFIL') return { estado: 'error', mensaje: 'Tu cuenta no tiene un perfil interno asignado. Pide acceso a un administrador.', cerrar: false };
    if (error.code === 'USUARIO_INACTIVO') return { estado: 'error', mensaje: 'Tu cuenta está desactivada.', cerrar: false };
    if (error.status === 0) return { estado: 'error', mensaje: error.message, cerrar: false };
  }
  const detalle = error instanceof Error ? error.message : String(error);
  return { estado: 'error', mensaje: `No se pudo validar la sesión: ${detalle}`, cerrar: false };
}
