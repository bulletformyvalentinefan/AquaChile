import { describe, expect, it, vi } from 'vitest';
import { reposEnMemoria } from '../../test/fakes.js';
import type { ClienteM365, WorkspaceM365 } from './m365.model.js';
import { procesarLote, sincronizarDelta, sincronizarPlanner } from './m365.worker.js';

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
    async deltaDrive() { return { items: [], deltaLink: null }; },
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

  it('crea el bucket que falta y la tarea de Planner', async () => {
    const repos = reposEnMemoria();
    await repos.m365.guardar({ nombre: 'Demo', tenantDominio: 'demo.onmicrosoft.com', siteId: 's', driveId: 'd' });
    await repos.outbox.encolar('20000000-0000-4000-8000-000000000001', 'crear_tarea_planner', {
      titulo: 'Pedro - Operador',
      etapa: 'Entrevista Agendada',
    });
    const cliente = clienteFalso();
    const crearBucket = vi.fn(async () => ({ id: 'b-nuevo', name: 'Entrevista Agendada' }));
    const crearTareaPlanner = vi.fn(async () => ({ id: 't-nueva' }));
    cliente.crearBucket = crearBucket;
    cliente.crearTareaPlanner = crearTareaPlanner;
    const guardar = vi.fn(async () => {});

    await procesarLote({ cliente, outbox: repos.outbox, workspace: repos.m365, guardarResultado: guardar });

    expect(crearBucket).toHaveBeenCalledWith(expect.anything(), 'Entrevista Agendada');
    expect(crearTareaPlanner).toHaveBeenCalledWith(expect.anything(), 'Pedro - Operador', 'b-nuevo');
    expect(guardar).toHaveBeenCalledWith('20000000-0000-4000-8000-000000000001', expect.objectContaining({ planner_task_id: 't-nueva' }));
  });

  it('envía el correo pendiente y deja los payloads inválidos en error', async () => {
    const repos = reposEnMemoria();
    await repos.m365.guardar({ nombre: 'Demo', tenantDominio: 'demo.onmicrosoft.com', siteId: 's', driveId: 'd' });
    await repos.outbox.encolar('s1', 'enviar_correo', { para: 'a@demo.cl', asunto: 'Hola', cuerpo: 'Cuerpo' });
    await repos.outbox.encolar('s2', 'crear_carpeta_sharepoint', {});
    await repos.outbox.encolar('s3', 'crear_tarea_planner', { etapa: 'x' });
    await repos.outbox.encolar('s4', 'agendar_entrevista', { fecha: '2026-11-25' });
    await repos.outbox.encolar('s5', 'procesar_transcripcion', { onlineMeetingId: 'm1' });
    await repos.outbox.encolar('s6', 'operacion_desconocida', {});
    const enviarCorreo = vi.fn(async () => {});
    const cliente = clienteFalso();
    cliente.enviarCorreo = enviarCorreo;

    await procesarLote({ cliente, outbox: repos.outbox, workspace: repos.m365, guardarResultado: async () => {} });

    expect(enviarCorreo).toHaveBeenCalledWith(expect.anything(), 'a@demo.cl', 'Hola', 'Cuerpo');
    expect(repos.outboxDatos.filter((o) => o.status === 'error' || o.status === 'pendiente')).toHaveLength(5);
    expect(repos.outboxDatos.some((o) => o.lastError?.includes('Operación no soportada'))).toBe(true);
  });

  it('refleja los cambios de bucket de Planner', async () => {
    const repos = reposEnMemoria();
    await repos.m365.guardar({ nombre: 'Demo', tenantDominio: 'demo.onmicrosoft.com', siteId: 's', driveId: 'd', plannerPlanId: 'plan-1' });
    const cliente = clienteFalso();
    cliente.listarTareas = async () => [{ id: 't1', titulo: 'x', bucketId: 'b2', bucketNombre: 'x', porcentaje: 0, inicio: null, vencimiento: null, creado: '2026-11-01T00:00:00Z' }];
    cliente.listarBuckets = async () => [{ id: 'b2', name: 'Entrevista Agendada' }];
    const guardarEtapa = vi.fn(async () => {});

    const cambios = await sincronizarPlanner({
      cliente,
      workspace: repos.m365,
      listarSolicitudesPlanner: async () => [{ id: 's1', plannerTaskId: 't1', etapa: 'Evaluación Recibida', estado: 'En proceso' }],
      guardarEtapa,
    });

    expect(cambios).toBe(1);
    expect(guardarEtapa).toHaveBeenCalledWith('s1', 'Entrevista Agendada', 'En proceso');
  });

  it('no reabre una solicitud finalizada desde Planner', async () => {
    const repos = reposEnMemoria();
    await repos.m365.guardar({ nombre: 'Demo', tenantDominio: 'demo.onmicrosoft.com', siteId: 's', driveId: 'd', plannerPlanId: 'plan-1' });
    const cliente = clienteFalso();
    cliente.listarTareas = async () => [{ id: 't1', titulo: 'x', bucketId: 'b2', bucketNombre: 'x', porcentaje: 0, inicio: null, vencimiento: null, creado: '2026-11-01T00:00:00Z' }];
    cliente.listarBuckets = async () => [{ id: 'b2', name: 'Entrevista Agendada' }];
    const guardarEtapa = vi.fn(async () => {});

    const cambios = await sincronizarPlanner({
      cliente,
      workspace: repos.m365,
      listarSolicitudesPlanner: async () => [{ id: 's1', plannerTaskId: 't1', etapa: 'Evaluación Recibida', estado: 'Finalizada' }],
      guardarEtapa,
    });

    expect(cambios).toBe(0);
    expect(guardarEtapa).not.toHaveBeenCalled();
  });

  it('guarda el deltaLink de SharePoint', async () => {
    const repos = reposEnMemoria();
    await repos.m365.guardar({ nombre: 'Demo', tenantDominio: 'demo.onmicrosoft.com', siteId: 's', driveId: 'd' });
    const cliente = clienteFalso();
    cliente.deltaDrive = async () => ({ items: [{ id: 'i1', nombre: 'CV', esCarpeta: false, tamano: 1, url: null, modificado: null }], deltaLink: 'delta-2' });

    const cambios = await sincronizarDelta({ cliente, workspace: repos.m365 });

    expect(cambios).toBe(1);
    expect((await repos.m365.obtener())?.deltaLink).toBe('delta-2');
  });
});

describe('worker M365: documentos de la familia', () => {
  it('procesa la generación de la pauta y la entrevista', async () => {
    const repos = reposEnMemoria();
    await repos.m365.guardar({ nombre: 'Demo', tenantDominio: 'demo.onmicrosoft.com', siteId: 's', driveId: 'd' });
    await repos.outbox.encolar('20000000-0000-4000-8000-000000000001', 'generar_informe', {});
    const generarDocumentosFamilia = vi.fn(async () => {});

    const procesadas = await procesarLote({
      cliente: clienteFalso(),
      outbox: repos.outbox,
      workspace: repos.m365,
      guardarResultado: async () => {},
      generarDocumentosFamilia,
    });

    expect(procesadas).toBe(1);
    expect(generarDocumentosFamilia).toHaveBeenCalledWith('20000000-0000-4000-8000-000000000001');
    expect(repos.outboxDatos[0].status).toBe('ok');
  });
});
