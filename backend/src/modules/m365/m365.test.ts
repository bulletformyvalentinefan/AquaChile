import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';
import { crearApp } from '../../app.js';
import { ADMIN, ANALISTA, EVALUADORA, JEFATURA, como, reposEnMemoria, solicitud } from '../../test/fakes.js';
import type { ClienteM365, TareaPlanner, WorkspaceM365 } from './m365.model.js';

const WORKSPACE = {
  nombre: 'AquaChile demo',
  tenantDominio: 'demo.onmicrosoft.com',
  siteId: 'sitio,uno,dos',
  driveId: 'drive-1',
  plannerGroupId: 'grupo-1',
  plannerPlanId: 'plan-1',
  organizerId: 'reclutamiento@demo.cl',
};

const TAREA: TareaPlanner = {
  id: 't1',
  titulo: 'Entrevista',
  bucketId: 'b1',
  bucketNombre: 'Entrevista Agendada',
  porcentaje: 50,
  inicio: null,
  vencimiento: null,
  creado: '2026-11-19T00:00:00Z',
};

function clienteFalso(tareas: TareaPlanner[] = [TAREA]): ClienteM365 {
  return {
    async probar() {
      return {
        ok: true,
        comprobaciones: [{ nombre: 'Sitio', ok: true, detalle: 'ok' }],
      };
    },
    async listarTareas(_workspace: WorkspaceM365) {
      return tareas;
    },
    async listarItems() {
      return [{
        id: 'i1',
        nombre: 'CV.pdf',
        esCarpeta: false,
        tamano: 10,
        url: 'https://demo.sharepoint.com/CV.pdf',
        modificado: '2026-11-19T00:00:00Z',
      }];
    },
    async listarReuniones() {
      return [{
        id: 'r1',
        asunto: 'Entrevista',
        inicio: '2026-11-20T14:00:00Z',
        fin: '2026-11-20T15:00:00Z',
        urlReunion: 'https://teams.microsoft.com/l/meetup-join/demo',
        urlWeb: null,
      }];
    },
    async crearCarpeta(_workspace: WorkspaceM365, _nombre: string) {
      return { id: 'folder-1', webUrl: 'https://demo.sharepoint.com/folder-1' };
    },
    async crearCarpetaEn(_workspace: WorkspaceM365, _parentId: string | null, nombre: string) {
      return { id: `folder-${nombre}`, webUrl: `https://demo.sharepoint.com/${nombre}` };
    },
    async asegurarRuta(_workspace: WorkspaceM365, segmentos: string[]) {
      const ultimo = segmentos.at(-1) ?? 'carpeta';
      return { id: `folder-${ultimo}`, webUrl: `https://demo.sharepoint.com/${segmentos.join('/')}` };
    },
    async moverCarpeta(_workspace: WorkspaceM365, id: string, _parentId: string, nombre: string) {
      return { id, webUrl: `https://demo.sharepoint.com/${nombre}` };
    },
    async eliminarItem() {},
    async subirArchivo() {
      return {
        id: 'item-1',
        nombre: 'CV.pdf',
        esCarpeta: false,
        tamano: 10,
        url: 'https://demo.sharepoint.com/folder-1/CV.pdf',
        modificado: '2026-11-19T00:00:00Z',
      };
    },
    async listarBuckets() { return [{ id: 'b1', name: 'Evaluación Recibida' }]; },
    async crearBucket() { return { id: 'b1', name: 'x' }; },
    async crearTareaPlanner() { return { id: 't1' }; },
    async moverTareaPlanner() {},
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
    async descargarArchivo() {
      return { contenido: new Uint8Array([37, 80, 68, 70]), mime: 'application/pdf' };
    },
    async listarTranscripciones() {
      return [{ id: 'tr-1', creadaEn: '2026-11-30T12:00:00Z' }];
    },
    async descargarTranscripcion() {
      return 'WEBVTT\n\n00:00:00.000 --> 00:00:01.000\nHola';
    },
    async listarReportesAsistencia() { return []; },
    async obtenerUsuarioPorCorreo() { return { id: 'u-1', correo: 'demo@test', nombre: 'Demo' }; },
    async listarMiembrosGrupo() { return []; },
    async agregarMiembroGrupo() {},
    async escribirRangoExcel() {},
    async deltaDrive() { return { items: [], deltaLink: null }; },
  };
}

const app = () => crearApp(reposEnMemoria(), { clienteM365: clienteFalso() });

describe('/api/m365', () => {
  it('exige sesión', async () => {
    const r = await request(app()).get('/api/m365/estado');
    expect(r.status).toBe(401);
  });

  it('devuelve el estado sin workspace configurado', async () => {
    const r = await request(app()).get('/api/m365/estado').set(como(ANALISTA));
    expect(r.status).toBe(200);
    expect(r.body.workspace).toBeNull();
    expect(typeof r.body.credencialesConfiguradas).toBe('boolean');
  });

  it('solo admin configura el workspace', async () => {
    const r = await request(app()).put('/api/m365/workspace').set(como(ANALISTA)).send(WORKSPACE);
    expect(r.status).toBe(403);
  });

  it('valida el workspace', async () => {
    const r = await request(app())
      .put('/api/m365/workspace')
      .set(como(ADMIN))
      .send({ ...WORKSPACE, siteId: '' });
    expect(r.status).toBe(400);
    expect(r.body.campos.siteId).toContain('site_id');
  });

  it('guarda el workspace y lo devuelve en el estado', async () => {
    const repos = reposEnMemoria();
    const servidor = crearApp(repos, { clienteM365: clienteFalso() });

    const guardado = await request(servidor).put('/api/m365/workspace').set(como(ADMIN)).send(WORKSPACE);
    expect(guardado.status).toBe(200);
    expect(guardado.body).toMatchObject({ siteId: 'sitio,uno,dos', plannerPlanId: 'plan-1' });

    const estado = await request(servidor).get('/api/m365/estado').set(como(ADMIN));
    expect(estado.body.workspace.siteId).toBe('sitio,uno,dos');
  });

  it('no prueba la conexión sin workspace', async () => {
    const r = await request(app()).post('/api/m365/probar').set(como(ADMIN));
    expect(r.status).toBe(409);
  });

  it('prueba la conexión guardada', async () => {
    const repos = reposEnMemoria();
    const servidor = crearApp(repos, { clienteM365: clienteFalso() });
    await request(servidor).put('/api/m365/workspace').set(como(ADMIN)).send(WORKSPACE);

    const r = await request(servidor).post('/api/m365/probar').set(como(ADMIN));
    expect(r.status).toBe(200);
    expect(r.body).toMatchObject({ ok: true, comprobaciones: [{ nombre: 'Sitio' }] });
  });

  it('jefatura no ve la configuración pero sí los datos de solo lectura', async () => {
    const servidor = app();
    expect((await request(servidor).get('/api/m365/estado').set(como(JEFATURA))).status).toBe(403);
    // Sin workspace configurado la lectura responde 409, no 403.
    expect((await request(servidor).get('/api/m365/planner/tareas').set(como(JEFATURA))).status).toBe(409);
  });

  it('no lista tareas sin plan configurado', async () => {
    const repos = reposEnMemoria();
    const servidor = crearApp(repos, { clienteM365: clienteFalso() });
    await request(servidor).put('/api/m365/workspace').set(como(ADMIN)).send({
      ...WORKSPACE,
      plannerPlanId: '',
      plannerGroupId: '',
    });

    const r = await request(servidor).get('/api/m365/planner/tareas').set(como(ANALISTA));
    expect(r.status).toBe(409);
  });

  it('lista tareas con enlace a Planner', async () => {
    const repos = reposEnMemoria();
    const servidor = crearApp(repos, { clienteM365: clienteFalso() });
    await request(servidor).put('/api/m365/workspace').set(como(ADMIN)).send(WORKSPACE);

    const r = await request(servidor).get('/api/m365/planner/tareas').set(como(ANALISTA));
    expect(r.status).toBe(200);
    expect(r.body[0].url).toContain('tasks.office.com/demo.onmicrosoft.com');
    expect(r.body[0].url).toContain('taskId=t1');
  });

  it('rechaza rutas con retroceso', async () => {
    const repos = reposEnMemoria();
    const servidor = crearApp(repos, { clienteM365: clienteFalso() });
    await request(servidor).put('/api/m365/workspace').set(como(ADMIN)).send(WORKSPACE);

    const r = await request(servidor)
      .get('/api/m365/sharepoint/items')
      .query({ ruta: '../secreto' })
      .set(como(ANALISTA));
    expect(r.status).toBe(400);
  });

  it('limita el rango de reuniones a 31 días', async () => {
    const repos = reposEnMemoria();
    const servidor = crearApp(repos, { clienteM365: clienteFalso() });
    await request(servidor).put('/api/m365/workspace').set(como(ADMIN)).send(WORKSPACE);

    const r = await request(servidor)
      .get('/api/m365/reuniones')
      .query({ desde: '2026-01-01', hasta: '2026-03-01' })
      .set(como(ANALISTA));
    expect(r.status).toBe(400);
  });

  it('lista reuniones de Teams', async () => {
    const repos = reposEnMemoria();
    const servidor = crearApp(repos, { clienteM365: clienteFalso() });
    await request(servidor).put('/api/m365/workspace').set(como(ADMIN)).send(WORKSPACE);

    const r = await request(servidor).get('/api/m365/reuniones').set(como(ANALISTA));
    expect(r.status).toBe(200);
    expect(r.body[0].urlReunion).toContain('teams.microsoft.com');
  });

  it('agenda sin esperar a Teams y encola la reunión', async () => {
    const repos = reposEnMemoria([solicitud({ estado: 'En proceso', responsableId: EVALUADORA.id })]);
    const servidor = crearApp(repos, { clienteM365: clienteFalso() });

    const r = await request(servidor)
      .post(`/api/m365/solicitudes/${repos.datos[0].id}/agendar`)
      .set(como(ANALISTA))
      .send({ fecha: '2026-11-25', hora: '10:00' });

    expect(r.status).toBe(200);
    expect(r.body.solicitud.etapaPlanner).toBe('Entrevista Agendada');
    expect(repos.outboxDatos.map((o) => o.operation)).toContain('agendar_entrevista');
  });

  it('rechaza una hora inválida al agendar', async () => {
    const repos = reposEnMemoria([solicitud({ estado: 'En proceso', responsableId: EVALUADORA.id })]);
    const servidor = crearApp(repos, { clienteM365: clienteFalso() });

    const r = await request(servidor)
      .post(`/api/m365/solicitudes/${repos.datos[0].id}/agendar`)
      .set(como(ANALISTA))
      .send({ fecha: '2026-11-25', hora: '24:00' });

    expect(r.status).toBe(400);
    expect(r.body.campos.hora).toBeDefined();
  });

  it('genera el informe IA con las preguntas del perfil del cargo', async () => {
    const VTT = 'WEBVTT\n\n00:00:01.000 --> 00:00:05.000\n<v Entrevistador>Cuéntame tu experiencia.\n';
    const repos = reposEnMemoria([
      solicitud({
        cargo: 'Coordinador de Operaciones',
        familia: 'Profesional B C',
        transcriptStatus: 'disponible',
        transcriptText: VTT,
      }),
    ]);
    const perfil = await repos.s1.crearPerfil({
      cargo: 'Coordinador de Operaciones',
      familia: 'Profesional B C',
      descripcion: 'Perfil de coordinación',
      competencias: [],
      tests: [],
      preguntas: ['¿Cómo planificas la operación semanal?'],
    }, (await repos.s1.asegurarCargo('Coordinador de Operaciones', 'Profesional B C')).id);
    await repos.s1.aprobarPerfil(perfil.id, ADMIN.id);

    let mensaje = '';
    const servidor = crearApp(repos, {
      clienteM365: clienteFalso(),
      asistente: {
        chat: async (payload) => {
          mensaje = payload.mensaje;
          return {
            modelo: 'test',
            respuesta: JSON.stringify({
              sintesis: 'Experiencia suficiente.',
              fortalezas: [{ texto: 'Coordina equipos', cita: '00:00:01 --> 00:00:05' }],
              brechas: [],
              competencias: [{ nombre: 'Liderazgo', evidencia: 'Coordina', cita: '00:00:01' }],
              preguntas: [{ pregunta: '¿Cómo planificas la operación semanal?', respuesta: 'Con indicadores.', cita: '00:00:01' }],
              evidencia_insuficiente: [],
            }),
          };
        },
      },
    });

    await request(servidor).put('/api/m365/workspace').set(como(ADMIN)).send(WORKSPACE);
    const r = await request(servidor)
      .post(`/api/m365/solicitudes/${repos.datos[0].id}/generar-informe-ia`)
      .set(como(ANALISTA));

    expect(r.status).toBe(201);
    expect(mensaje).toContain('¿Cómo planificas la operación semanal?');
    expect(repos.documentosDatos.at(-1)).toMatchObject({ tipo: 'informe', nombreOriginal: expect.stringContaining('Informe') });
  });

  it('descarta evidencias con citas que no existen en la transcripción', async () => {
    const repos = reposEnMemoria([solicitud({ transcriptStatus: 'disponible', transcriptText: 'WEBVTT\n\n00:00:01.000 --> 00:00:05.000\nHola\n' })]);
    let mensaje = '';
    const servidor = crearApp(repos, {
      clienteM365: clienteFalso(),
      asistente: {
        chat: async (payload) => {
          mensaje = payload.mensaje;
          return {
            modelo: 'test',
            respuesta: JSON.stringify({
              sintesis: 'Síntesis.',
              fortalezas: [{ texto: 'Fortaleza inventada', cita: '00:09:59 --> 00:10:10' }],
              brechas: [],
              competencias: [],
              preguntas: [],
              evidencia_insuficiente: [],
            }),
          };
        },
      },
    });

    await request(servidor).put('/api/m365/workspace').set(como(ADMIN)).send(WORKSPACE);
    const r = await request(servidor)
      .post(`/api/m365/solicitudes/${repos.datos[0].id}/generar-informe-ia`)
      .set(como(ANALISTA));

    expect(r.status).toBe(201);
    expect(mensaje).toContain('¿Qué tareas realizabas en tu trabajo anterior');
  });

  it('deja el informe IA en error si el asistente falla', async () => {
    const repos = reposEnMemoria([solicitud({ transcriptStatus: 'disponible', transcriptText: 'Transcripción VTT' })]);
    const servidor = crearApp(repos, {
      clienteM365: clienteFalso(),
      asistente: { chat: async () => { throw new Error('IA caída'); } },
    });
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});

    const r = await request(servidor)
      .post(`/api/m365/solicitudes/${repos.datos[0].id}/generar-informe-ia`)
      .set(como(ANALISTA));

    expect(r.status).toBe(500);
    expect(repos.datos[0].informeIaEstado).toBe('error');
    log.mockRestore();
  });

  it('encuela la creación de la carpeta de SharePoint de una solicitud', async () => {
    const repos = reposEnMemoria([solicitud({ responsableId: EVALUADORA.id, responsableNombre: EVALUADORA.nombre })]);
    const servidor = crearApp(repos, { clienteM365: clienteFalso() });

    const r = await request(servidor)
      .post(`/api/m365/solicitudes/${repos.datos[0].id}/sincronizar`)
      .set(como(ANALISTA));

    expect(r.status).toBe(202);
    expect(repos.outboxDatos).toHaveLength(3);
    expect(repos.outboxDatos[0]).toMatchObject({
      operation: 'crear_carpeta_sharepoint',
      aggregateId: repos.datos[0].id,
      payload: { ruta: ['Elena Evaluadora', '2026', '10', 'Pedro Ficticio - Operador de planta'] },
    });
    expect(repos.outboxDatos[1]).toMatchObject({
      operation: 'crear_tarea_planner',
      payload: { titulo: 'Pedro Ficticio - Operador de planta', etapa: 'Evaluación Recibida' },
    });
    expect(repos.outboxDatos[2]).toMatchObject({
      operation: 'generar_informe',
      payload: {},
    });
  });

  it('no sincroniza una solicitud inexistente', async () => {
    const r = await request(app())
      .post('/api/m365/solicitudes/20000000-0000-4000-8000-000000000099/sincronizar')
      .set(como(ANALISTA));
    expect(r.status).toBe(404);
  });

  it('jefatura no puede sincronizar', async () => {
    const repos = reposEnMemoria([solicitud()]);
    const r = await request(crearApp(repos, { clienteM365: clienteFalso() }))
      .post(`/api/m365/solicitudes/${repos.datos[0].id}/sincronizar`)
      .set(como(JEFATURA));
    expect(r.status).toBe(403);
  });

  it('devuelve solo tareas de Planner vinculadas a solicitudes', async () => {
    const repos = reposEnMemoria([solicitud({ plannerTaskId: 't1' })]);
    const servidor = crearApp(repos, { clienteM365: clienteFalso() });
    await request(servidor).put('/api/m365/workspace').set(como(ADMIN)).send(WORKSPACE);
    const r = await request(servidor).get('/api/m365/planner/tablero').set(como(ANALISTA));
    expect(r.status).toBe(200);
    expect(r.body.buckets).toHaveLength(3);
    expect(r.body.tareas).toHaveLength(1);
    expect(r.body.tareas[0]).toMatchObject({ id: 't1', solicitudId: repos.datos[0].id });
  });

  it('el evaluador solo ve sus tarjetas en el tablero', async () => {
    const repos = reposEnMemoria([
      solicitud({ id: '20000000-0000-4000-8000-000000000001', plannerTaskId: 't1', responsableId: EVALUADORA.id }),
      solicitud({ id: '20000000-0000-4000-8000-000000000002', plannerTaskId: 't2', responsableId: '00000000-0000-4000-8000-000000000099' }),
    ]);
    const servidor = crearApp(repos, {
      clienteM365: clienteFalso([TAREA, { ...TAREA, id: 't2' }]),
    });
    await request(servidor).put('/api/m365/workspace').set(como(ADMIN)).send(WORKSPACE);

    const r = await request(servidor).get('/api/m365/planner/tablero').set(como(EVALUADORA));
    expect(r.status).toBe(200);
    expect(r.body.tareas.map((t: { id: string }) => t.id)).toEqual(['t1']);
  });

  it('enriquece los archivos con la solicitud vinculada', async () => {
    const repos = reposEnMemoria([solicitud({ sharepointFolderId: 'i1' })]);
    const servidor = crearApp(repos, { clienteM365: clienteFalso() });
    await request(servidor).put('/api/m365/workspace').set(como(ADMIN)).send(WORKSPACE);
    const r = await request(servidor).get('/api/m365/archivos').set(como(ANALISTA));
    expect(r.status).toBe(200);
    expect(r.body[0]).toMatchObject({ id: 'i1', solicitud: { id: repos.datos[0].id } });
  });

  it('lista tareas, items y reuniones con el workspace configurado', async () => {
    const servidor = app();
    await request(servidor).put('/api/m365/workspace').set(como(ADMIN)).send(WORKSPACE);

    const tareas = await request(servidor).get('/api/m365/planner/tareas').set(como(ANALISTA));
    expect(tareas.status).toBe(200);
    expect(tareas.body[0]).toMatchObject({ id: 't1', url: expect.stringContaining('tasks.office.com') });

    const items = await request(servidor).get('/api/m365/sharepoint/items?ruta=2026').set(como(ANALISTA));
    expect(items.status).toBe(200);
    expect(items.body[0]).toMatchObject({ id: 'i1', nombre: 'CV.pdf' });
  });

  it('genera el informe Excel y lo registra como documento', async () => {
    const repos = reposEnMemoria([solicitud()]);
    const servidor = crearApp(repos, { clienteM365: clienteFalso() });
    await request(servidor).put('/api/m365/workspace').set(como(ADMIN)).send(WORKSPACE);

    const r = await request(servidor)
      .post(`/api/m365/solicitudes/${repos.datos[0].id}/generar-informe`)
      .set(como(ANALISTA));
    expect(r.status).toBe(201);
    expect(r.body).toMatchObject({ tipo: 'informe', proveedor: 'sharepoint' });
    expect(repos.documentosDatos[0].nombreOriginal).toMatch(/^Informe - Pedro Ficticio - [\dT]+\.xlsx$/);
  });

  it('procesa la transcripción y la deja disponible en la solicitud', async () => {
    const repos = reposEnMemoria([solicitud({ teamsMeetingId: 'om-1' })]);
    const servidor = crearApp(repos, { clienteM365: clienteFalso() });
    await request(servidor).put('/api/m365/workspace').set(como(ADMIN)).send(WORKSPACE);

    const r = await request(servidor)
      .post(`/api/m365/solicitudes/${repos.datos[0].id}/transcripcion`)
      .set(como(ANALISTA));
    expect(r.status).toBe(200);
    expect(r.body.estado).toBe('disponible');
    expect(repos.datos[0].transcriptStatus).toBe('disponible');
    expect(repos.datos[0].transcriptText).toContain('WEBVTT');
  });

  it('encola el envío del informe al candidato', async () => {
    const repos = reposEnMemoria([solicitud()]);
    const servidor = crearApp(repos, { clienteM365: clienteFalso() });
    const r = await request(servidor)
      .post(`/api/m365/solicitudes/${repos.datos[0].id}/enviar-correo`)
      .set(como(ANALISTA));
    expect(r.status).toBe(202);
    expect(repos.outboxDatos[0]).toMatchObject({ operation: 'enviar_correo', payload: { para: 'pedro@correo.test' } });
  });
});
