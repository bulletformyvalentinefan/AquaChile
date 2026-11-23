// Suscripción tenant-wide a transcripciones de Teams y encolado de avisos.
import type { ClienteM365, NotificacionGraph, SuscripcionGraph } from './m365.model.js';
import type { RepoOutbox } from './outbox.repository.js';
import type { RepoSuscripcionesGraph } from './suscripciones.repository.js';

const RECURSO = 'communications/onlineMeetings/getAllTranscripts';
const DURACION_MS = 55 * 60 * 1000;
const RENOVAR_ANTES_MS = 10 * 60 * 1000;

interface Deps {
  repo: RepoSuscripcionesGraph;
  cliente: Pick<ClienteM365, 'crearSuscripcion' | 'renovarSuscripcion' | 'eliminarSuscripcion'>;
  outbox: RepoOutbox;
  notificationUrl: string;
  clientState: string;
}

function expiracion(): string {
  return new Date(Date.now() + DURACION_MS).toISOString();
}

function partesTranscripcion(resource: string | undefined): { meetingId: string; transcriptId: string } | null {
  if (!resource) return null;
  let decoded: string;
  try {
    decoded = decodeURIComponent(resource);
  } catch {
    return null;
  }
  const match = /^communications\/onlineMeetings\/([^/]+)\/transcripts\/([^/]+)$/.exec(decoded);
  if (!match) return null;
  return { meetingId: match[1], transcriptId: match[2] };
}

export function crearServicioSuscripcionesGraph({ repo, cliente, outbox, notificationUrl, clientState }: Deps) {
  async function crear(): Promise<SuscripcionGraph | null> {
    if (!notificationUrl || !clientState) return null;
    const exp = expiracion();
    const suscripcion = await cliente.crearSuscripcion({
      resource: RECURSO,
      notificationUrl,
      clientState,
      expirationDateTime: exp,
    });
    await repo.guardar({
      subscriptionId: suscripcion.id,
      resource: RECURSO,
      clientState,
      expirationDateTime: suscripcion.expirationDateTime ?? exp,
    });
    return suscripcion;
  }

  return {
    // Crea o renueva la suscripción. Se llama al arrancar y cada 30 minutos.
    async asegurar(): Promise<boolean> {
      if (!notificationUrl || !clientState) return false;
      const actual = await repo.obtenerActiva(RECURSO);
      if (actual && new Date(actual.expirationDateTime).getTime() > Date.now() + RENOVAR_ANTES_MS) {
        return false;
      }

      if (actual) {
        const exp = expiracion();
        try {
          const renovada = await cliente.renovarSuscripcion(actual.subscriptionId, exp);
          await repo.actualizarExpiracion(actual.id, renovada.expirationDateTime ?? exp);
          return true;
        } catch (error) {
          await repo.marcarError(actual.id);
          try {
            await cliente.eliminarSuscripcion(actual.subscriptionId);
          } catch {
            // La suscripción pudo haber expirado; se recrea igualmente.
          }
          console.warn('No se pudo renovar la suscripción Graph:', error instanceof Error ? error.message : error);
        }
      }

      await crear();
      return true;
    },

    // Valida el clientState y encola cada transcripción avisada por Graph.
    async procesarNotificacion(notificaciones: NotificacionGraph[]): Promise<number> {
      let encoladas = 0;
      for (const n of notificaciones) {
        if (n.clientState !== clientState || n.changeType !== 'created') continue;
        const partes = partesTranscripcion(n.resource);
        if (!partes) continue;
        const key = `${n.subscriptionId ?? 'sin-suscripcion'}:${n.resource}`;
        const nueva = await repo.registrarEvento({
          notificationKey: key,
          subscriptionId: n.subscriptionId ?? null,
          resource: n.resource!,
        });
        if (!nueva) continue;
        await outbox.encolar(partes.meetingId, 'procesar_transcripcion', {
          onlineMeetingId: partes.meetingId,
          transcriptId: partes.transcriptId,
        });
        encoladas += 1;
      }
      return encoladas;
    },
  };
}

export type ServicioSuscripcionesGraph = ReturnType<typeof crearServicioSuscripcionesGraph>;
