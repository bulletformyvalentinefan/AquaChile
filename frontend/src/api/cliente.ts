// Cliente HTTP hacia el backend. Todas las llamadas de la app pasan por aquí.

export const API_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:3000';

export class ErrorApi extends Error {
  constructor(
    public status: number,
    message: string,
    public campos: Record<string, string> = {},
  ) {
    super(message);
  }
}

export async function pedir<T>(ruta: string, opciones: RequestInit = {}): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${API_URL}${ruta}`, {
      ...opciones,
      headers: { 'Content-Type': 'application/json', ...opciones.headers },
    });
  } catch {
    throw new ErrorApi(0, 'No se pudo conectar con el servidor. ¿Está corriendo el backend?');
  }
  const cuerpo = res.status === 204 ? null : await res.json().catch(() => null);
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
