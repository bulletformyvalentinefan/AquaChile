// Adaptador de producción: elige la capa de datos según la configuración.
//
// - VITE_DATA_MODE=api + VITE_API_URL: API Go real, con sesión de Supabase Auth.
// - En cualquier otro caso: modo demo explícito (fixtures en memoria).
//
// No hay término medio: si el modo API falla, el error sube a la interfaz y
// nunca se reemplaza por datos de demostración (REQ-QA-07).
import { createApi, type ApiDatos } from './api-client';
import { createDemoApi } from './api-demo';
import { crearClienteBackend } from './backend';
import { obtenerToken } from './supabase';
import type { Usuario } from './types';

const modo = (import.meta.env.VITE_DATA_MODE as string | undefined) ?? 'fixtures';
const apiUrl = (import.meta.env.VITE_API_URL as string | undefined) ?? '';

/** Modo de datos activo: "api" cuando hay backend configurado. */
export const dataMode: 'fixtures' | 'api' = modo === 'api' && apiUrl ? 'api' : 'fixtures';

let usuarioDemoActual: Usuario | null = null;

/** El modo demo lee el usuario elegido en la pantalla de ingreso demo. */
export function fijarUsuarioDemo(usuario: Usuario | null) {
  usuarioDemoActual = usuario;
}

/** Capa de datos de la aplicación. */
export const api: ApiDatos =
  dataMode === 'api' ? createApi(crearClienteBackend(apiUrl, obtenerToken)) : createDemoApi(() => usuarioDemoActual);
