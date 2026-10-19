// Operaciones de negocio: llaman a la API y SOLO si responde bien actualizan
// el estado. Un fallo deja el estado intacto y propaga un error legible para
// que la pantalla lo muestre (sin toast de éxito ni auditoría ficticia).

import type { Dispatch } from 'react';
import type { ApiDatos } from './api-client';
import { ErrorApi } from './backend';
import type { Action } from './estado';
import type { Ajuste, CambiosSolicitud, Categoria, EstadoFlujo, Evaluacion, NuevaSolicitud, Solicitud } from './types';

/** Error de una operación, con errores por campo si el servidor los envió. */
export class ErrorOperacion extends Error {
  readonly code: string;
  readonly campos: Record<string, string>;
  constructor(message: string, code: string, campos: Record<string, string> = {}) {
    super(message);
    this.name = 'ErrorOperacion';
    this.code = code;
    this.campos = campos;
  }
}

/** Texto de error para la interfaz. */
export function textoError(error: unknown): string {
  if (error instanceof Error) return error.message;
  return 'Ocurrió un error inesperado.';
}

function normalizar(error: unknown): ErrorOperacion {
  if (error instanceof ErrorOperacion) return error;
  if (error instanceof ErrorApi) return new ErrorOperacion(error.message, error.code, error.campos);
  const code = error && typeof error === 'object' && 'code' in error ? String((error as { code: unknown }).code) : 'ERROR';
  return new ErrorOperacion(textoError(error), code);
}

export function crearAcciones(api: ApiDatos, dispatch: Dispatch<Action>, alExpirarSesion: () => void) {
  async function ejecutar<T>(operacion: () => Promise<T>): Promise<T> {
    try {
      return await operacion();
    } catch (error) {
      if (error instanceof ErrorApi && error.status === 401) alExpirarSesion();
      throw normalizar(error);
    }
  }

  const aplicar = (solicitud: Solicitud) => {
    dispatch({ type: 'SOLICITUD', solicitud });
    return solicitud;
  };

  return {
    aceptarPostulacion: (id: string) =>
      ejecutar(async () => {
        const solicitud = await api.aceptarPostulacion(id);
        dispatch({ type: 'POSTULACION_DECIDIDA', id });
        return aplicar(solicitud);
      }),

    rechazarPostulacion: (id: string, motivo: string) =>
      ejecutar(async () => {
        if (!motivo) throw new ErrorOperacion('Selecciona un motivo de rechazo.', 'VALIDACION');
        await api.rechazarPostulacion(id, motivo);
        dispatch({ type: 'POSTULACION_DECIDIDA', id });
      }),

    crearSolicitud: (nueva: NuevaSolicitud) => ejecutar(async () => aplicar(await api.crearSolicitud(nueva))),

    actualizarSolicitud: (solicitud: Solicitud, cambios: CambiosSolicitud) =>
      ejecutar(async () => aplicar(await api.actualizarSolicitud(solicitud.id, solicitud.version, cambios))),

    eliminarSolicitud: (id: string, motivo: string) =>
      ejecutar(async () => {
        await api.eliminarSolicitud(id, motivo);
        dispatch({ type: 'QUITAR_SOLICITUD', id });
      }),

    transicionar: (solicitud: Solicitud, destino: EstadoFlujo) =>
      ejecutar(async () => aplicar(await api.transicionar(solicitud.id, destino, solicitud.version))),

    guardarEvaluacion: (solicitudId: string, borrador: Evaluacion) => ejecutar(() => api.guardarEvaluacion(solicitudId, borrador)),

    aprobarEvaluacion: (solicitudId: string, categoria: Categoria, ajuste: Ajuste) =>
      ejecutar(async () => aplicar(await api.aprobarEvaluacion(solicitudId, categoria, ajuste))),

    leerNotificacion: (id: string) =>
      ejecutar(async () => {
        await api.leerNotificacion(id);
        dispatch({ type: 'NOTIF_LEIDA', id });
      }),

    leerTodas: () =>
      ejecutar(async () => {
        await api.leerTodasNotificaciones();
        dispatch({ type: 'NOTIFS_LEIDAS' });
      }),

    refrescarNotificaciones: () => ejecutar(async () => dispatch({ type: 'NOTIFS', notifs: await api.listarNotificaciones() })),

    /** Lecturas puntuales (también traducen la sesión expirada). */
    leer: <T,>(operacion: () => Promise<T>) => ejecutar(operacion),
  };
}

export type Acciones = ReturnType<typeof crearAcciones>;

// --- Postulación pública ---
const ETIQUETAS: Record<string, string> = {
  nombre_completo: 'Nombre',
  correo: 'Correo',
  cargo_interes: 'Cargo',
  familia_cargo: 'Familia de cargo',
  consentimiento: 'Consentimiento',
  cv: 'CV',
};

/** Traduce el error del servidor a mensajes para el formulario. */
export function erroresDeEnvio(error: unknown): string[] {
  if (error instanceof ErrorApi) {
    if (error.status === 429) return ['Demasiados envíos desde tu conexión. Intenta más tarde.'];
    const campos = Object.entries(error.campos).map(([campo, msg]) => `${ETIQUETAS[campo] ?? campo}: ${msg}`);
    if (campos.length) return campos;
    return [error.message];
  }
  return ['No pudimos recibir tu postulación. Revisa tu conexión e intenta de nuevo.'];
}
