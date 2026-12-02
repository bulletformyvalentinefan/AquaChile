import { describe, expect, it, vi } from 'vitest';
import { clienteM365Falso, documento, reposEnMemoria, solicitud } from '../../test/fakes.js';
import { crearServicioNotificaciones } from '../notificaciones/notificaciones.service.js';
import ExcelJS from 'exceljs';
import { construirPautaExcel, crearServicioM365 } from './m365.service.js';

const WORKSPACE = {
  nombre: 'Demo',
  tenantDominio: 'demo.onmicrosoft.com',
  siteId: 'sitio',
  driveId: 'drive-1',
  plannerPlanId: 'plan-1',
  organizerId: 'rrhh@demo.cl',
};

function montar(extra: Parameters<typeof reposEnMemoria>[0] = []) {
  const repos = reposEnMemoria(extra);
  const registro: string[] = [];
  const cliente = clienteM365Falso(registro);
  const notificaciones = crearServicioNotificaciones({
    repo: repos.mensajes,
    proveedor: { enviar: vi.fn(async () => ({})) },
  });
  const servicio = crearServicioM365({
    repo: repos.m365,
    outbox: repos.outbox,
    solicitudes: repos.solicitudes,
    candidatos: repos.candidatos,
    documentos: repos.documentos,
    evaluaciones: repos.evaluaciones,
    cliente,
    asistente: { chat: vi.fn(async () => ({ modelo: 'test', respuesta: '{}' })) },
    notificaciones,
    usuarios: repos.usuarios,
    credencialesConfiguradas: true,
  });
  return { repos, cliente, registro, servicio };
}

describe('servicio M365: operaciones del worker', () => {
  it('mueve el CV desde la bandeja a la carpeta de la solicitud', async () => {
    const { repos, registro, servicio } = montar([solicitud({ sharepointFolderId: 'f1' })]);
    await repos.m365.guardar(WORKSPACE);
    const cv = { nombre: 'cv.pdf', mime: 'application/pdf', bytes: 4, url: 'https://pendiente/cv.pdf', itemId: 'i-1', textoExtraido: 'texto' };
    repos.documentosDatos.push(documento({ solicitudId: repos.datos[0].id, tipo: 'cv', url: cv.url }));

    await servicio.moverCv(repos.datos[0].id, cv);

    expect(registro).toContain('moverArchivo:i-1->f1');
    expect(repos.documentosDatos.at(-1)).toMatchObject({ url: 'https://demo.sharepoint.com/f1/cv.pdf' });
  });

  it('reubica la carpeta cuando cambia el responsable y reconcilia pendientes', async () => {
    const { repos, registro, servicio } = montar([
      solicitud({
        sharepointFolderId: 'f1',
        sharepointFolderPath: 'Otro/2026/10/Pedro - Operador de planta',
        responsableNombre: 'Elena Evaluadora',
        fechaSolicitud: '2026-11-01',
      }),
    ]);
    await repos.m365.guardar(WORKSPACE);

    expect(await servicio.reubicarCarpeta(repos.datos[0].id)).toBe(true);
    expect(registro.some((l) => l.startsWith('moverCarpeta:f1'))).toBe(true);
    expect(repos.datos[0].sharepointFolderPath).toBe('Elena Evaluadora/2026/11/Pedro Ficticio - Operador de planta');

    const cambios = await servicio.reconciliar();
    expect(cambios).toBeGreaterThan(0);
  });

  it('mueve la tarjeta de Planner a la etapa pedida', async () => {
    const { repos, cliente, servicio } = montar([solicitud({ plannerTaskId: 't1' })]);
    await repos.m365.guardar(WORKSPACE);
    const mover = vi.spyOn(cliente, 'moverTareaPlanner');
    cliente.listarBuckets = async () => [{ id: 'b2', name: 'Entrevista Agendada' }];

    expect(await servicio.moverTareaPlanner(repos.datos[0].id, 'Entrevista Agendada')).toBe(true);
    expect(mover).toHaveBeenCalledWith(expect.objectContaining(WORKSPACE), 't1', 'b2');
  });

  it('crea la reunión de Teams y la guarda en la solicitud', async () => {
    const { repos, cliente, servicio } = montar([
      solicitud({ responsableId: '00000000-0000-4000-8000-000000000003', responsableNombre: 'Elena Evaluadora' }),
    ]);
    await repos.m365.guardar(WORKSPACE);
    cliente.crearReunion = async () => ({ id: 'online-1', joinUrl: 'https://teams.demo/join' });

    await servicio.crearReunionEntrevista(repos.datos[0].id, '2026-12-01', '10:00');

    expect(repos.datos[0]).toMatchObject({
      joinWebUrl: 'https://teams.demo/join',
      teamsMeetingId: 'online-1',
      etapaPlanner: 'Entrevista Agendada',
    });
    expect(repos.mensajesCola.some((m) => m.plantilla === 'entrevista_agendada')).toBe(true);
  });

  it('procesa la transcripción notificada por Graph', async () => {
    const { repos, cliente, servicio } = montar([
      solicitud({ teamsMeetingId: 'om-1', joinWebUrl: 'https://teams.demo/join' }),
    ]);
    await repos.m365.guardar(WORKSPACE);
    cliente.descargarTranscripcion = async () => 'WEBVTT\n\n00:00:00.000 --> 00:00:01.000\nHola';

    await servicio.procesarTranscripcionNotificada('om-1', 'tr-1');

    expect(repos.datos[0].transcriptStatus).toBe('disponible');
    expect(repos.datos[0].transcriptText).toContain('WEBVTT');
  });

  it('cierra la etapa con el fin real del reporte de asistencia', async () => {
    const { repos, cliente, servicio } = montar([
      solicitud({
        etapaPlanner: 'Entrevista Agendada',
        fechaEntrevista: '2026-01-10',
        horaEntrevista: '10:00',
        teamsMeetingId: 'om-1',
        joinWebUrl: 'https://teams.demo/join',
      }),
    ]);
    await repos.m365.guardar(WORKSPACE);
    cliente.listarReportesAsistencia = async () => [{
      id: 'rep-1',
      inicio: '2026-01-10T13:00:00Z',
      fin: '2026-01-10T14:05:00Z',
    }];

    await servicio.procesarPendientes();

    expect(repos.datos[0]).toMatchObject({
      etapaPlanner: 'Entrevista Realizada',
      reunionInicioEn: '2026-01-10T13:00:00Z',
      reunionFinEn: '2026-01-10T14:05:00Z',
    });
  });

  it('sincroniza los usuarios internos al grupo de Microsoft 365', async () => {
    const { repos, cliente, servicio } = montar();
    await repos.m365.guardar({ ...WORKSPACE, plannerGroupId: 'grupo-1' });
    cliente.listarMiembrosGrupo = async () => [{ id: 'u-2' }];
    cliente.obtenerUsuarioPorCorreo = async (_workspace, correo) => ({
      id: correo === 'admin@demo.cl' ? 'u-1' : 'u-2',
      correo,
      nombre: correo,
    });
    const agregar = vi.fn(async () => {});
    cliente.agregarMiembroGrupo = agregar;

    const resultado = await servicio.sincronizarEquipo();

    expect(resultado.total).toBeGreaterThan(0);
    expect(agregar).toHaveBeenCalledWith(expect.objectContaining({ plannerGroupId: 'grupo-1' }), 'grupo-1', 'u-1');
    expect(resultado.agregados).toContain('admin@demo.cl');
  });
});

describe('servicio M365: documentos de la familia', () => {
  it('arma la pauta con columnas, texto envuelto y espacio para notas', async () => {
    const buffer = await construirPautaExcel({
      candidatoNombre: 'Pedro Ficticio',
      cargo: 'Operador de planta',
      familia: 'Operativo',
      responsable: 'Elena Evaluadora',
      preguntas: ['¿Qué tareas realizabas?', 'Cuéntame un riesgo que hayas visto.'],
    });
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(buffer);
    const ws = wb.getWorksheet('Pauta');
    expect(ws).toBeTruthy();
    expect(ws!.getCell('A1').value).toBe('Pauta de entrevista psicolaboral');
    expect(ws!.getColumn(2).width).toBe(78);
    expect(ws!.getCell('B10').value).toBe('¿Qué tareas realizabas?');
    expect(ws!.getCell('B10').alignment.wrapText).toBe(true);
    expect(ws!.getCell('C10').alignment.wrapText).toBe(true);
    expect(ws!.getRow(10).height).toBe(54);
  });

  it('usa un nombre alternativo si el archivo de SharePoint está bloqueado', async () => {
    const { repos, cliente, servicio } = montar([
      solicitud({
        sharepointFolderId: 'f1',
        candidatoNombre: 'Pedro Ficticio',
        cargo: 'Operador de planta',
        familia: 'Operativo',
        responsableNombre: 'Elena Evaluadora',
      }),
    ]);
    await repos.m365.guardar(WORKSPACE);
    vi.spyOn(cliente, 'subirArchivo').mockRejectedValueOnce(new Error('Microsoft 365 no está disponible. (notAllowed)'));

    await servicio.generarDocumentosFamilia(repos.datos[0].id);

    const pauta = repos.documentosDatos.find((documento) => documento.tipo === 'informe');
    expect(pauta?.nombreOriginal).toMatch(/^Pauta - Pedro Ficticio - Operador de planta - \d{14}\.xlsx$/);
  });

  it('genera la pauta Excel y la entrevista Word sin pisar documentos existentes', async () => {
    const { repos, servicio } = montar([
      solicitud({
        sharepointFolderId: 'f1',
        candidatoNombre: 'Pedro Ficticio',
        cargo: 'Operador de planta',
        familia: 'Operativo',
        responsableNombre: 'Elena Evaluadora',
      }),
    ]);
    await repos.m365.guardar(WORKSPACE);
    const id = repos.datos[0].id;

    const primera = await servicio.generarDocumentosFamilia(id);
    expect(primera.creados).toEqual(['informe', 'entrevista']);

    const docs = repos.documentosDatos.filter((documento) => documento.solicitudId === id);
    expect(docs.map((documento) => documento.tipo).sort()).toEqual(['entrevista', 'informe']);
    expect(docs.find((documento) => documento.tipo === 'informe')?.nombreOriginal)
      .toMatch(/^Pauta - Pedro Ficticio - Operador de planta\.xlsx$/);
    expect(docs.find((documento) => documento.tipo === 'entrevista')?.nombreOriginal)
      .toMatch(/^Entrevista - Pedro Ficticio - Operador de planta\.docx$/);

    expect((await servicio.generarDocumentosFamilia(id)).creados).toEqual([]);
  });
});
