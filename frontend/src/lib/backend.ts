// Cliente HTTP de la API Go de AquaChile.
//
// El frontend nunca habla directo con Supabase: pide los datos al backend y
// el backend los resuelve con el rol de la sesión (REQ-FE-01, REQ-SEC-01).
// Este módulo solo sabe hablar HTTP; el mapeo a los tipos de la interfaz vive
// en api-client.ts.

/** Error de la API con el código de negocio que devuelve el backend. */
export class ErrorApi extends Error {
  readonly code: string;
  readonly status: number;

  constructor(code: string, message: string, status: number) {
    super(message);
    this.name = 'ErrorApi';
    this.code = code;
    this.status = status;
  }
}

/** Parámetros de query admitidos por el cliente. */
export type Parametros = Record<string, string | number | boolean | undefined | null>;

/** Envoltura de respuestas paginadas del backend. */
export interface Envoltura<T> {
  data: T;
  meta?: {
    page: number;
    perPage: number;
    total: number;
    pages: number;
  };
}

/** Contrato mínimo que la interfaz necesita para consume la API. */
export interface ClienteBackend {
  get<T>(ruta: string, parametros?: Parametros): Promise<T>;
  post<T>(ruta: string, cuerpo?: unknown): Promise<T>;
}

/** Fuente del token de sesión. Devuelve null si no hay sesión. */
export type ObtenerToken = () => string | null | Promise<string | null>;

const TIEMPO_LIMITE_MS = 15_000;

/** Normaliza la base URL quitando la barra final. */
export function normalizarBase(base: string): string {
  return base.replace(/\/+$/, '');
}

/** Construye la query string, omitiendo los parámetros vacíos. */
export function construirQuery(parametros?: Parametros): string {
  if (!parametros) return '';
  const search = new URLSearchParams();
  for (const [clave, valor] of Object.entries(parametros)) {
    if (valor === undefined || valor === null || valor === '') continue;
    search.set(clave, String(valor));
  }
  const query = search.toString();
  return query ? `?${query}` : '';
}

/** Extrae el mensaje de error de una respuesta de error del backend. */
export function mensajeDeError(cuerpo: unknown, estado: number): { codigo: string; mensaje: string } {
  if (cuerpo && typeof cuerpo === 'object' && 'error' in cuerpo) {
    const error = (cuerpo as { error?: { code?: string; message?: string } }).error;
    if (error && typeof error.code === 'string' && typeof error.message === 'string') {
      return { codigo: error.code, mensaje: error.message };
    }
  }
  return { codigo: 'ERROR_API', mensaje: `La API respondió con estado ${estado}.` };
}

/**
 * Crea un cliente HTTP contra la API Go.
 *
 * El token se pide en cada petición para que la sesión rotada por Supabase
 * Auth se refleje sin recrear el cliente.
 */
export function crearClienteBackend(baseUrl: string, obtenerToken: ObtenerToken): ClienteBackend {
  const base = normalizarBase(baseUrl);

  async function pedir(metodo: 'GET' | 'POST', ruta: string, parametros?: Parametros, cuerpo?: unknown) {
    const token = await obtenerToken();
    const cabeceras: Record<string, string> = { Accept: 'application/json' };
    if (token) cabeceras.Authorization = `Bearer ${token}`;

    let body: BodyInit | undefined;
    if (cuerpo instanceof FormData) {
      body = cuerpo;
    } else if (cuerpo !== undefined) {
      cabeceras['Content-Type'] = 'application/json';
      body = JSON.stringify(cuerpo);
    }

    let respuesta: Response;
    let texto: string;
    try {
      respuesta = await fetch(`${base}${ruta}${construirQuery(parametros)}`, {
        method: metodo,
        headers: cabeceras,
        body,
        signal: AbortSignal.timeout(TIEMPO_LIMITE_MS),
      });
      texto = await respuesta.text();
    } catch (error) {
      // Estos fallos no tienen respuesta HTTP. El estado 0 los diferencia.
      if (error instanceof DOMException && error.name === 'TimeoutError') {
        throw new ErrorApi('TIEMPO_AGOTADO', 'La consulta tardo demasiado. Intenta nuevamente.', 0);
      }
      if (error instanceof TypeError) {
        throw new ErrorApi('SIN_CONEXION', 'No se pudo conectar con el servidor. Revisa tu conexion e intenta nuevamente.', 0);
      }
      throw error;
    }
    let cuerpoRespuesta: unknown = null;
    if (texto) {
      try {
        cuerpoRespuesta = JSON.parse(texto);
      } catch {
        cuerpoRespuesta = null;
      }
    }

    if (!respuesta.ok) {
      const { codigo, mensaje } = mensajeDeError(cuerpoRespuesta, respuesta.status);
      throw new ErrorApi(codigo, mensaje, respuesta.status);
    }
    return cuerpoRespuesta;
  }

  return {
    get: <T,>(ruta: string, parametros?: Parametros) => pedir('GET', ruta, parametros) as Promise<T>,
    post: <T,>(ruta: string, cuerpo?: unknown) => pedir('POST', ruta, undefined, cuerpo) as Promise<T>,
  };
}
