// Servicio de notificaciones: arma el mensaje, lo encola y lo entrega fuera del request.
import type { PlantillaMensaje } from './notificaciones.model.js';
import type { FiltrosMensaje } from './notificaciones.model.js';
import { construirMensaje, type DatosPlantilla } from './notificaciones.plantillas.js';
import type { ErrorEnvio, ProveedorCorreo } from './notificaciones.proveedor.js';
import type { RepoMensajes } from './notificaciones.repository.js';

export interface EntradaNotificacion {
  plantilla: PlantillaMensaje;
  destinatario: string;
  datos?: DatosPlantilla;
  candidatoId?: string | null;
  solicitudId?: string | null;
  postulacionId?: string | null;
  metadata?: Record<string, unknown>;
}

export function crearServicioNotificaciones({ repo, proveedor }: { repo: RepoMensajes; proveedor: ProveedorCorreo }) {
  return {
    // Encola sin bloquear ni romper la operación de negocio si el correo falla.
    async encolar(entrada: EntradaNotificacion) {
      if (!entrada.destinatario.trim()) return null;
      const { asunto, cuerpo } = construirMensaje(entrada.plantilla, entrada.datos ?? {});
      return repo.crear({
        candidatoId: entrada.candidatoId ?? null,
        solicitudId: entrada.solicitudId ?? null,
        postulacionId: entrada.postulacionId ?? null,
        destinatario: entrada.destinatario.trim().toLowerCase(),
        plantilla: entrada.plantilla,
        asunto,
        cuerpo,
        metadata: entrada.metadata ?? {},
      });
    },

    listar: (filtros: FiltrosMensaje) => repo.listar(filtros),

    reintentar: (id: string) => repo.reintentar(id),

    async procesar(limite = 20): Promise<number> {
      const pendientes = await repo.reclamar(limite);
      for (const mensaje of pendientes) {
        try {
          await proveedor.enviar(mensaje);
          await repo.marcarEnviado(mensaje.id);
        } catch (error) {
          const reintentable = error instanceof Error && 'reintentable' in error
            ? Boolean((error as ErrorEnvio).reintentable)
            : true;
          await repo.marcarError(
            mensaje.id,
            error instanceof Error ? error.message : 'Error desconocido',
            reintentable,
          );
        }
      }
      return pendientes.length;
    },
  };
}

export type ServicioNotificaciones = ReturnType<typeof crearServicioNotificaciones>;
