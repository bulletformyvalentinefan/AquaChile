import { describe, expect, it, vi } from 'vitest';
import { reposEnMemoria } from '../../test/fakes.js';
import type { ClienteM365, WorkspaceM365 } from './m365.model.js';
import { procesarLote } from './m365.worker.js';

function clienteFalso(): ClienteM365 {
  return {
    async probar() { return { ok: true, comprobaciones: [] }; },
    async listarTareas() { return []; },
    async listarItems() { return []; },
    async listarReuniones() { return []; },
    async crearCarpeta(_ws: WorkspaceM365, nombre: string) {
      return { id: 'f-1', webUrl: `https://demo.sharepoint.com/${nombre}` };
    },
    async eliminarItem() {},
    async subirArchivo() {
      return { id: 'i-1', nombre: 'CV.pdf', esCarpeta: false, tamano: 10, url: 'https://demo.sharepoint.com/f-1/CV.pdf', modificado: '2026-11-19T00:00:00Z' };
    },
    async listarBuckets() { return []; },
    async crearBucket() { return { id: 'b1', name: 'x' }; },
    async crearTareaPlanner() { return { id: 't1' }; },
    async enviarCorreo() {},
    async obtenerOnlineMeetingId() { return 'online-1'; },
    async actualizarReunionOnline() {},
    async crearSuscripcion(datos: { expirationDateTime: string }) {
      return { id: 'sub-1', expirationDateTime: datos.expirationDateTime };
    },
    async renovarSuscripcion(id: string, expirationDateTime: string) {
      return { id, expirationDateTime };
    },
    async eliminarSuscripcion() {},
  };
}

describe('worker M365', () => {
  it('crea la carpeta y guarda el resultado', async () => {
    const repos = reposEnMemoria();
    await repos.m365.guardar({ nombre: 'Demo', tenantDominio: 'demo.onmicrosoft.com', siteId: 's', driveId: 'd' });
    await repos.outbox.encolar('20000000-0000-4000-8000-000000000001', 'crear_carpeta_sharepoint', { nombre: 'Pedro - Operador' });
    const guardar = vi.fn(async () => {});

    const procesadas = await procesarLote({
      cliente: clienteFalso(),
      outbox: repos.outbox,
      workspace: repos.m365,
      guardarResultado: guardar,
    });

    expect(procesadas).toBe(1);
    expect(guardar).toHaveBeenCalledWith('20000000-0000-4000-8000-000000000001', expect.objectContaining({
      sharepoint_folder_id: 'f-1',
      sync_estado: 'SINCRONIZADO',
    }));
    expect(repos.outboxDatos[0].status).toBe('ok');
  });

  it('procesa el movimiento del CV', async () => {
    const repos = reposEnMemoria();
    await repos.m365.guardar({ nombre: 'Demo', tenantDominio: 'demo.onmicrosoft.com', siteId: 's', driveId: 'd' });
    const cv = { nombre: 'cv.pdf', mime: 'application/pdf', bytes: 4, url: 'https://pendiente/cv.pdf', itemId: 'i-1', textoExtraido: null };
    await repos.outbox.encolar('20000000-0000-4000-8000-000000000001', 'mover_cv', { cv });
    const moverCv = vi.fn(async () => {});

    const procesadas = await procesarLote({
      cliente: clienteFalso(),
      outbox: repos.outbox,
      workspace: repos.m365,
      guardarResultado: async () => {},
      moverCv,
    });

    expect(procesadas).toBe(1);
    expect(moverCv).toHaveBeenCalledWith('20000000-0000-4000-8000-000000000001', cv);
    expect(repos.outboxDatos[0].status).toBe('ok');
  });

  it('procesa el agendamiento de la entrevista', async () => {
    const repos = reposEnMemoria();
    await repos.m365.guardar({ nombre: 'Demo', tenantDominio: 'demo.onmicrosoft.com', siteId: 's', driveId: 'd' });
    await repos.outbox.encolar('20000000-0000-4000-8000-000000000001', 'agendar_entrevista', {
      fecha: '2026-11-25',
      hora: '10:00',
      organizador: 'reclutamiento@demo.cl',
    });
    const agendarEntrevista = vi.fn(async () => {});

    const procesadas = await procesarLote({
      cliente: clienteFalso(),
      outbox: repos.outbox,
      workspace: repos.m365,
      guardarResultado: async () => {},
      agendarEntrevista,
    });

    expect(procesadas).toBe(1);
    expect(agendarEntrevista).toHaveBeenCalledWith(
      '20000000-0000-4000-8000-000000000001',
      '2026-11-25',
      '10:00',
      'reclutamiento@demo.cl',
    );
    expect(repos.outboxDatos[0].status).toBe('ok');
  });

  it('procesa el aviso de transcripción', async () => {
    const repos = reposEnMemoria();
    await repos.m365.guardar({ nombre: 'Demo', tenantDominio: 'demo.onmicrosoft.com', siteId: 's', driveId: 'd' });
    await repos.outbox.encolar('meeting-1', 'procesar_transcripcion', {
      onlineMeetingId: 'meeting-1',
      transcriptId: 'transcript-1',
    });
    const procesarTranscripcion = vi.fn(async () => {});

    const procesadas = await procesarLote({
      cliente: clienteFalso(),
      outbox: repos.outbox,
      workspace: repos.m365,
      guardarResultado: async () => {},
      procesarTranscripcion,
    });

    expect(procesadas).toBe(1);
    expect(procesarTranscripcion).toHaveBeenCalledWith('meeting-1', 'transcript-1');
    expect(repos.outboxDatos[0].status).toBe('ok');
  });

  it('no procesa sin workspace configurado', async () => {
    const repos = reposEnMemoria();
    await repos.outbox.encolar('20000000-0000-4000-8000-000000000001', 'crear_carpeta_sharepoint', { nombre: 'X' });

    const procesadas = await procesarLote({
      cliente: clienteFalso(),
      outbox: repos.outbox,
      workspace: repos.m365,
      guardarResultado: async () => {},
    });

    expect(procesadas).toBe(0);
    expect(repos.outboxDatos[0].status).toBe('pendiente');
  });

  it('deja el error para reintento cuando Graph falla', async () => {
    const repos = reposEnMemoria();
    await repos.m365.guardar({ nombre: 'Demo', tenantDominio: 'demo.onmicrosoft.com', siteId: 's', driveId: 'd' });
    await repos.outbox.encolar('20000000-0000-4000-8000-000000000001', 'crear_carpeta_sharepoint', { nombre: 'X' });

    const cliente = clienteFalso();
    cliente.crearCarpeta = async () => { throw new Error('boom'); };
    await procesarLote({ cliente, outbox: repos.outbox, workspace: repos.m365, guardarResultado: async () => {} });

    expect(repos.outboxDatos[0].status).toBe('pendiente');
    expect(repos.outboxDatos[0].lastError).toBe('boom');
  });
});
