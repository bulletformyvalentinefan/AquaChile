// Adaptador de producción. Los tests inyectan su cliente en createApi.
//
// La fuente de datos es la API Go. El modo "fixtures" queda para trabajar sin
// backend (demos offline); el modo "api" es el real y no cae a fixtures si
// el servidor falla: el error sube a la interfaz (REQ-QA-07).
import { createApi } from './api-client';
import { crearClienteBackend, type ClienteBackend } from './backend';
import { obtenerToken, supabase } from './supabase';
import { resolveDataConfig } from './data-config';

const config = resolveDataConfig(import.meta.env);
export const configurationError = config.error;

/** Modo de datos activo: "api" cuando hay backend configurado. */
export const dataMode = config.mode;
export const usaFixtures = dataMode === 'fixtures';

/** Cliente de la API Go, o null si el frontend corre con fixtures. */
export const clienteBackend: ClienteBackend | null =
  dataMode === 'api' ? (config.error ? {
    get: async () => { throw new Error(config.error!); },
    post: async () => { throw new Error(config.error!); },
  } : crearClienteBackend(config.url, obtenerToken)) : null;

export const { fetchSolicitudes, fetchPostulaciones, fetchMetricas, enviarPostulacion, fetchPerfil } = createApi(
  clienteBackend,
);

// La sesión de Supabase Auth sigue siendo la fuente del token.
export { supabase };
