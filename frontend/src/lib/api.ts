// Adaptador de producción. Los tests inyectan su cliente en createApi.
import { createApi } from './api-client';
import { supabase } from './supabase';

export const { fetchSolicitudes, fetchPostulaciones, fetchMetricas, enviarPostulacion } = createApi(supabase);
