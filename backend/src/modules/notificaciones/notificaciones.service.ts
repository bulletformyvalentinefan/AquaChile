// Servicio de notificaciones: arma el mensaje, lo encola y lo entrega fuera del request.
import { noEncontrado } from '../../errores.js';
import type { RepoSolicitudes } from '../solicitudes/solicitudes.repository.js';
import type { Usuario } from '../usuarios/usuarios.repository.js';
import type { PlantillaMensaje } from './notificaciones.model.js';
import type { FiltrosMensaje } from './notificaciones.model.js';
import { construirMensaje, type DatosPlantilla } from './notificaciones.plantillas.js';
import { esDominioDePrueba } from './notificaciones.destinatarios.js';
import type { ErrorEnvio, ProveedorCorreo } from './notificaciones.proveedor.js';
import type { RepoMensajes } from './notificaciones.repository.js';
import type { RepoPlantillas } from './plantillas.repository.js';

export interface EntradaNotificacion {
  plantilla: PlantillaMensaje;
  destinatario: string;
  datos?: DatosPlantilla;
  candidatoId?: string | null;
  solicitudId?: string | null;
  postulacionId?: string | null;
  metadata?: Record<string, unknown>;
}

export function crearServicioNotificaciones({ repo, proveedor, maxDiario = 280, solicitudes, plantillas, bloquearDominiosDePrueba = false }: { repo: RepoMensajes; proveedor: ProveedorCorreo; maxDiario?: number; solicitudes?: RepoSolicitudes; plantillas?: RepoPlantillas; bloquearDominiosDePrueba?: boolean }) {
  return {
    // Encola sin bloquear ni romper la operación de negocio si el correo falla.
    async encolar(entrada: EntradaNotificacion) {
      if (!entrada.destinatario.trim()) return null;
      const destinatario = entrada.destinatario.trim().toLowerCase();
      if (bloquearDominiosDePrueba && esDominioDePrueba(destinatario)) {
        await repo.bloquear(destinatario, 'dominio de prueba');
        return null;
      }
      if (await repo.bloqueado(destinatario)) return null;
      const personalizada = await plantillas?.obtener(entrada.plantilla);
      const { asunto, cuerpo } = construirMensaje(entrada.plantilla, entrada.datos ?? {}, personalizada);
      const clave = entrada.metadata?.clave
        ? `${destinatario}:${entrada.plantilla}:${String(entrada.metadata.clave)}`
        : null;
      return repo.crear({
        candidatoId: entrada.candidatoId ?? null,
        solicitudId: entrada.solicitudId ?? null,
        postulacionId: entrada.postulacionId ?? null,
        destinatario,
        plantilla: entrada.plantilla,
        asunto,
        cuerpo,
        metadata: entrada.metadata ?? {},
        clave,
      });
    },

    // El evaluador solo ve correos de sus solicitudes; jefatura debe filtrar
    // por solicitud (no hay volcado global de correos con PII).
    async listar(filtros: FiltrosMensaje, usuario?: Usuario) {
      if (usuario?.rol === 'evaluador' || usuario?.rol === 'jefatura') {
        if (!filtros.solicitudId) return [];
        if (solicitudes) {
          const solicitud = await solicitudes.obtener(filtros.solicitudId);
          if (!solicitud) throw noEncontrado('Solicitud');
          if (usuario.rol === 'evaluador' && solicitud.responsableId !== usuario.id) throw noEncontrado('Solicitud');
        }
      }
      return repo.listar(filtros);
    },

    reintentar: (id: string) => repo.reintentar(id),

    resumen: () => repo.resumen(),

    async procesar(limite = 20): Promise<number> {
      const cupo = await repo.reservarCupo(limite, maxDiario);
      if (!cupo) return 0;
      const pendientes = await repo.reclamar(cupo);
      for (const mensaje of pendientes) {
        try {
          const { proveedorId } = await proveedor.enviar(mensaje);
          await repo.marcarEnviado(mensaje.id, proveedorId ?? null);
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
