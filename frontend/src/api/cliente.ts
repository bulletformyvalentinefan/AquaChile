// Cliente HTTP hacia el backend. Todas las llamadas de la app pasan por aquí.
import { leerToken } from '../lib/sesion';

// En producción el frontend y la API comparten dominio, así que las rutas son
// relativas (`/api/...`). En desarrollo Vite redirige `/api` al backend local.
export const API_URL = (import.meta.env.VITE_API_URL ?? '').trim().replace(/\/+$/, '');

export class ErrorApi extends Error {
  constructor(
    public status: number,
    message: string,
    public campos: Record<string, string> = {},
  ) {
    super(message);
  }
}

// La sesión expira en el servidor: cualquier 401 autenticado avisa a la app
// para que limpie el token y vuelva al login.
let alExpirarSesion: (() => void) | null = null;

export function registrarExpiracionSesion(manejador: (() => void) | null): void {
  alExpirarSesion = manejador;
}

export async function pedir<T>(ruta: string, opciones: RequestInit = {}): Promise<T> {
  let res: Response;
  const headers = new Headers(opciones.headers);
  if (!headers.has('Content-Type')) headers.set('Content-Type', 'application/json');
  const token = leerToken();
  if (token) headers.set('Authorization', `Bearer ${token}`);
  try {
    res = await fetch(`${API_URL}${ruta}`, { ...opciones, headers });
  } catch {
    throw new ErrorApi(0, 'No se pudo conectar con el servidor.');
  }
  const cuerpo = res.status === 204 ? null : await res.json().catch(() => null);
  if (res.status === 401 && !ruta.startsWith('/api/auth/') && token) alExpirarSesion?.();
  if (!res.ok) throw new ErrorApi(res.status, cuerpo?.error ?? `Error ${res.status}`, cuerpo?.campos);
  return cuerpo as T;
}

// Arma ?a=1&b=2 omitiendo valores vacíos.
export function query(params: object): string {
  const q = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== null && v !== '') q.set(k, String(v));
  const s = q.toString();
  return s ? `?${s}` : '';
}

export function mensajeError(e: unknown): string {
  return e instanceof Error ? e.message : 'Ocurrió un error inesperado';
}
