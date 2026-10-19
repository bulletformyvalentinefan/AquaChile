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
  /** Errores por campo de un 422 VALIDACION. */
  readonly campos: Record<string, string>;

  constructor(code: string, message: string, status: number, campos: Record<string, string> = {}) {
    super(message);
    this.name = 'ErrorApi';
    this.code = code;
    this.status = status;
    this.campos = campos;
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

/** Opciones por petición. */
export interface OpcionesPeticion {
  cabeceras?: Record<string, string>;
}

/** Contrato mínimo que la interfaz necesita para consumir la API. */
export interface ClienteBackend {
  get<T>(ruta: string, parametros?: Parametros): Promise<T>;
  post<T>(ruta: string, cuerpo?: unknown, opciones?: OpcionesPeticion): Promise<T>;
  put<T>(ruta: string, cuerpo?: unknown): Promise<T>;
  patch<T>(ruta: string, cuerpo?: unknown): Promise<T>;
  del<T>(ruta: string, cuerpo?: unknown): Promise<T>;
  /** Descarga binaria autenticada (documentos, CSV). */
  descargar(ruta: string, parametros?: Parametros): Promise<Blob>;
}

/** Fuente del token de sesión. Devuelve null si no hay sesión. */
export type ObtenerToken = () => string | null | Promise<string | null>;

const TIEMPO_LIMITE_MS = 15_000;
const TIEMPO_LIMITE_ARCHIVOS_MS = 60_000;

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

/** Extrae código, mensaje y errores por campo de una respuesta de error. */
export function mensajeDeError(cuerpo: unknown, estado: number): { codigo: string; mensaje: string; campos: Record<string, string> } {
  if (cuerpo && typeof cuerpo === 'object' && 'error' in cuerpo) {
    const { error, campos } = cuerpo as { error?: { code?: string; message?: string }; campos?: Record<string, string> };
    if (error && typeof error.code === 'string' && typeof error.message === 'string') {
      return { codigo: error.code, mensaje: error.message, campos: campos && typeof campos === 'object' ? campos : {} };
    }
  }
  return { codigo: 'ERROR_API', mensaje: `La API respondió con estado ${estado}.`, campos: {} };
}

type Metodo = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

/**
 * Crea un cliente HTTP contra la API Go.
 *
 * El token se pide en cada petición para que la sesión rotada por Supabase
 * Auth se refleje sin recrear el cliente.
 */
export function crearClienteBackend(baseUrl: string, obtenerToken: ObtenerToken): ClienteBackend {
  const base = normalizarBase(baseUrl);

  async function enviar(metodo: Metodo, ruta: string, parametros?: Parametros, cuerpo?: unknown, opciones?: OpcionesPeticion) {
    const token = await obtenerToken();
    const cabeceras: Record<string, string> = { Accept: 'application/json', ...opciones?.cabeceras };
    if (token) cabeceras.Authorization = `Bearer ${token}`;

    let body: BodyInit | undefined;
    if (cuerpo instanceof FormData) {
      body = cuerpo;
    } else if (cuerpo !== undefined) {
      cabeceras['Content-Type'] = 'application/json';
      body = JSON.stringify(cuerpo);
    }

    let respuesta: Response;
    try {
      respuesta = await fetch(`${base}${ruta}${construirQuery(parametros)}`, {
        method: metodo,
        headers: cabeceras,
        body,
        signal: AbortSignal.timeout(cuerpo instanceof FormData ? TIEMPO_LIMITE_ARCHIVOS_MS : TIEMPO_LIMITE_MS),
      });
    } catch {
      throw new ErrorApi('SIN_CONEXION', 'No se pudo contactar al servidor. Revisa tu conexión e intenta de nuevo.', 0);
    }

    if (!respuesta.ok) {
      const texto = await respuesta.text();
      let cuerpoError: unknown = null;
      try {
        cuerpoError = texto ? JSON.parse(texto) : null;
      } catch {
        cuerpoError = null;
      }
      const { codigo, mensaje, campos } = mensajeDeError(cuerpoError, respuesta.status);
      throw new ErrorApi(codigo, mensaje, respuesta.status, campos);
    }
    return respuesta;
  }

  async function pedirJSON(metodo: Metodo, ruta: string, parametros?: Parametros, cuerpo?: unknown, opciones?: OpcionesPeticion) {
    const respuesta = await enviar(metodo, ruta, parametros, cuerpo, opciones);
    const texto = await respuesta.text();
    if (!texto) return null;
    try {
      return JSON.parse(texto);
    } catch {
      throw new ErrorApi('RESPUESTA_INVALIDA', 'El servidor respondió en un formato inesperado.', respuesta.status);
    }
  }

  return {
    get: <T,>(ruta: string, parametros?: Parametros) => pedirJSON('GET', ruta, parametros) as Promise<T>,
    post: <T,>(ruta: string, cuerpo?: unknown, opciones?: OpcionesPeticion) =>
      pedirJSON('POST', ruta, undefined, cuerpo, opciones) as Promise<T>,
    put: <T,>(ruta: string, cuerpo?: unknown) => pedirJSON('PUT', ruta, undefined, cuerpo) as Promise<T>,
    patch: <T,>(ruta: string, cuerpo?: unknown) => pedirJSON('PATCH', ruta, undefined, cuerpo) as Promise<T>,
    del: <T,>(ruta: string, cuerpo?: unknown) => pedirJSON('DELETE', ruta, undefined, cuerpo) as Promise<T>,
    descargar: async (ruta: string, parametros?: Parametros) => (await enviar('GET', ruta, parametros)).blob(),
  };
}
