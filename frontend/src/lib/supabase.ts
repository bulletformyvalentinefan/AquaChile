// Cliente Supabase para la SESIÓN (Supabase Auth). Los datos del negocio no
// se leen de Supabase: los pide el frontend a la API Go (REQ-FE-01).
//
// Seguridad: solo se usan variables públicas VITE_*. La service_role nunca
// llega al navegador (REQ-SEC-01).

import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const anon = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

function crearSesion(): SupabaseClient | null {
  try {
    return url && anon && !url.includes('<') ? createClient(url, anon) : null;
  } catch {
    return null;
  }
}
export const supabase = crearSesion();

/**
 * Devuelve el token de acceso de la sesión actual, o null si no hay sesión.
 * El backend valida ese token con el JWKS y resuelve el rol en la tabla
 * usuarios; el frontend nunca decide el rol.
 */
export async function obtenerToken(): Promise<string | null> {
  if (!supabase) return null;
  const { data, error } = await supabase.auth.getSession();
  if (error || !data.session) return null;
  return data.session.access_token;
}
