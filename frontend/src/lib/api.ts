// Adaptador de producción. Los tests inyectan su cliente en createApi.
//
// La fuente de datos es la API Go. El modo "fixtures" queda para trabajar sin
// backend (demos offline); el modo "api" es el real y no cae a fixtures si
// el servidor falla: el error sube a la interfaz (REQ-QA-07).
import { createApi } from './api-client';
import { crearClienteBackend, type ClienteBackend } from './backend';
import { obtenerToken, supabase } from './supabase';

const modo = (import.meta.env.VITE_DATA_MODE as string | undefined) ?? 'fixtures';
const apiUrl = (import.meta.env.VITE_API_URL as string | undefined) ?? '';

/** Modo de datos activo: "api" cuando hay backend configurado. */
export const dataMode: 'fixtures' | 'api' = modo === 'api' && apiUrl ? 'api' : 'fixtures';

/** Cliente de la API Go, o null si el frontend corre con fixtures. */
export const clienteBackend: ClienteBackend | null =
  dataMode === 'api' ? crearClienteBackend(apiUrl, obtenerToken) : null;

export const { fetchSolicitudes, fetchPostulaciones, fetchMetricas, enviarPostulacion } = createApi(
  clienteBackend,
);

// La sesión de Supabase Auth sigue siendo la fuente del token.
export { supabase };
