import { describe, expect, it, vi } from 'vitest';
import type { RepoOutbox } from './outbox.repository.js';
import type { RepoSuscripcionesGraph, SuscripcionGuardada } from './suscripciones.repository.js';
import { crearServicioSuscripcionesGraph } from './suscripciones.service.js';

function montar() {
  let activa: SuscripcionGuardada | null = null;
  const eventos = new Set<string>();
  const repo: RepoSuscripcionesGraph = {
    async obtenerActiva() {
      return activa;
    },
    async guardar(datos) {
      activa = { id: 'fila-1', ...datos, estado: 'activa' };
      return activa;
    },
    async actualizarExpiracion(_id, expirationDateTime) {
      if (activa) activa = { ...activa, expirationDateTime };
    },
    async marcarError() {
      if (activa) activa = { ...activa, estado: 'error' };
    },
    async registrarEvento({ notificationKey }) {
      if (eventos.has(notificationKey)) return false;
      eventos.add(notificationKey);
      return true;
    },
  };
  const encolar = vi.fn(async () => ({}));
  const outbox = { encolar } as unknown as RepoOutbox;
  const cliente = {
    crearSuscripcion: vi.fn(async (datos: { expirationDateTime: string }) => ({
      id: 'sub-1',
      expirationDateTime: datos.expirationDateTime,
    })),
    renovarSuscripcion: vi.fn(async (_id: string, expirationDateTime: string) => ({
      id: 'sub-1',
      expirationDateTime,
    })),
    eliminarSuscripcion: vi.fn(async () => {}),
  };
  const servicio = crearServicioSuscripcionesGraph({
    repo,
    cliente,
    outbox,
    notificationUrl: 'https://aquachile.test/api/webhooks/graph',
    clientState: 'secreto',
  });
  return { servicio, cliente, encolar };
}

const notificacion = {
  subscriptionId: 'sub-1',
  clientState: 'secreto',
  changeType: 'created',
  resource: 'communications/onlineMeetings/meeting-1/transcripts/transcript-1',
};

describe('suscripciones Graph', () => {
  it('crea la suscripción tenant-wide y la reutiliza', async () => {
    const { servicio, cliente } = montar();

    expect(await servicio.asegurar()).toBe(true);
    expect(cliente.crearSuscripcion).toHaveBeenCalledWith(expect.objectContaining({
      resource: 'communications/onlineMeetings/getAllTranscripts',
      notificationUrl: 'https://aquachile.test/api/webhooks/graph',
    }));
    expect(await servicio.asegurar()).toBe(false);
  });

  it('encola una sola vez cada transcripción avisada', async () => {
    const { servicio, encolar } = montar();
    await servicio.asegurar();

    expect(await servicio.procesarNotificacion([notificacion])).toBe(1);
    expect(encolar).toHaveBeenCalledWith('meeting-1', 'procesar_transcripcion', {
      onlineMeetingId: 'meeting-1',
      transcriptId: 'transcript-1',
    });

    expect(await servicio.procesarNotificacion([notificacion])).toBe(0);
    expect(encolar).toHaveBeenCalledTimes(1);
  });

  it('ignora avisos con otro clientState o sin transcripción', async () => {
    const { servicio, encolar } = montar();
    await servicio.asegurar();

    expect(await servicio.procesarNotificacion([
      { ...notificacion, clientState: 'otro' },
      { ...notificacion, resource: 'communications/onlineMeetings/meeting-1' },
    ])).toBe(0);
    expect(encolar).not.toHaveBeenCalled();
  });
});
