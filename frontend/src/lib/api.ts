// Cableado de la demo: datos locales, sin API ni cliente de autenticación.
import { createApi } from './api-client';
import { resolveDataConfig } from './data-config';

const config = resolveDataConfig(import.meta.env);
export const configurationError = config.error;
export const dataMode = config.mode;
export const usaFixtures = true;
export const clienteBackend = null;
export const supabase = null;

export const { fetchSolicitudes, fetchPostulaciones, fetchMetricas, enviarPostulacion, fetchPerfil } = createApi(null);
