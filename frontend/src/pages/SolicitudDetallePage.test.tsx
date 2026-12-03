import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ErrorApi } from '../api/cliente';
import type { Mensaje } from '../lib/types';
import { EVALUADORA, renderEn, solicitud } from '../test/utils';
import { SolicitudDetallePage } from './SolicitudDetallePage';

const api = vi.hoisted(() => ({ obtener: vi.fn(), eventos: vi.fn(), cambiarEstado: vi.fn(), actualizar: vi.fn(), marcarConfirmacion: vi.fn(), cerrar: vi.fn() }));
const usuarios = vi.hoisted(() => ({ listar: vi.fn() }));
const evaluaciones = vi.hoisted(() => ({ listarPorSolicitud: vi.fn(), crear: vi.fn(), actualizar: vi.fn() }));
const notificaciones = vi.hoisted(() => ({ listar: vi.fn(), reenviar: vi.fn() }));
const documentos = vi.hoisted(() => ({ listar: vi.fn() }));
vi.mock('../api/solicitudes', () => ({ apiSolicitudes: api }));
vi.mock('../api/usuarios', () => ({ apiUsuarios: usuarios }));
vi.mock('../api/evaluaciones', () => ({ apiEvaluaciones: evaluaciones }));
vi.mock('../api/notificaciones', () => ({ apiNotificaciones: notificaciones }));
vi.mock('../api/documentos', () => ({ apiDocumentos: documentos }));

const ruta = { ruta: '/x/s1', patron: '/x/:id' };

const mensaje = (extra: Partial<Mensaje> = {}): Mensaje => ({
  id: 'm1',
  candidatoId: null,
  solicitudId: 's1',
  postulacionId: null,
  destinatario: 'ana@correo.test',
  plantilla: 'entrevista_agendada',
  asunto: 'Entrevista agendada',
  cuerpo: 'Hola Ana',
  estado: 'error',
  intentos: 5,
  proximoIntento: '2026-11-23T00:00:00Z',
  ultimoError: 'fetch failed',
  metadata: {},
  creadoEn: '2026-11-23T00:00:00Z',
  enviadoEn: null,
  ...extra,
});

beforeEach(() => {
  vi.clearAllMocks();
  api.obtener.mockResolvedValue(solicitud({ responsableId: EVALUADORA.id, responsableNombre: EVALUADORA.nombre }));
  api.eventos.mockResolvedValue([]);
  api.cambiarEstado.mockResolvedValue(solicitud({ estado: 'En proceso' }));
  usuarios.listar.mockResolvedValue([EVALUADORA]);
  evaluaciones.listarPorSolicitud.mockResolvedValue([]);
  notificaciones.listar.mockResolvedValue([]);
  notificaciones.reenviar.mockResolvedValue({ ok: true });
  documentos.listar.mockResolvedValue([]);
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('SolicitudDetallePage', () => {
  it('impide quitar al responsable mientras está en proceso', async () => {
    api.obtener.mockResolvedValue(solicitud({ estado: 'En proceso', responsableId: EVALUADORA.id, responsableNombre: EVALUADORA.nombre }));
    renderEn(<SolicitudDetallePage />, ruta);
    const selector = await screen.findByLabelText('Responsable');
    expect(screen.getByRole('option', { name: 'Sin asignar' })).toBeDisabled();
    await userEvent.selectOptions(selector, '');
    expect(selector).toHaveValue(EVALUADORA.id);
    expect(api.actualizar).not.toHaveBeenCalled();
  });

  it('cambia el estado', async () => {
    renderEn(<SolicitudDetallePage />, ruta);
    await userEvent.click(await screen.findByRole('button', { name: 'Marcar en proceso' }));
    expect(api.cambiarEstado).toHaveBeenCalledWith('s1', 'En proceso');
    expect(screen.queryByText(/Para finalizar la solicitud/)).not.toBeInTheDocument();
  });

  it('oculta Teams al terminar y muestra la transcripción disponible', async () => {
    api.obtener.mockResolvedValue(solicitud({
      estado: 'En proceso',
      etapaPlanner: 'Entrevista Realizada',
      fechaEntrevista: '2026-12-01',
      horaEntrevista: '10:00',
      reunionInicioEn: '2026-12-01T13:00:00Z',
      reunionFinEn: '2026-12-01T14:00:00Z',
      joinWebUrl: 'https://teams.test/reunion',
      transcriptStatus: 'disponible',
      transcriptUrl: 'https://sharepoint.test/transcripcion.vtt',
      responsableId: EVALUADORA.id,
      responsableNombre: EVALUADORA.nombre,
    }));
    renderEn(<SolicitudDetallePage />, ruta);

    expect(await screen.findByText('Finalizada')).toBeInTheDocument();
    expect(screen.getByText('Ver transcripción')).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /Entrar a Teams/ })).not.toBeInTheDocument();
  });

  it('no marca la entrevista como finalizada si la etapa está adelantada', async () => {
    api.obtener.mockResolvedValue(solicitud({
      estado: 'En proceso',
      etapaPlanner: 'Entrevista Realizada',
      fechaEntrevista: '2999-12-01',
      horaEntrevista: '10:00',
      reunionInicioEn: null,
      reunionFinEn: null,
      responsableId: EVALUADORA.id,
    }));
    renderEn(<SolicitudDetallePage />, ruta);

    expect(await screen.findByText('Programada')).toBeInTheDocument();
    expect(screen.queryByText('Finalizada')).not.toBeInTheDocument();
  });

  it('marca la entrevista como no realizada si el proceso se cerró antes', async () => {
    api.obtener.mockResolvedValue(solicitud({
      estado: 'Finalizada',
      etapaPlanner: 'Informe enviado',
      fechaEntrevista: '2999-12-01',
      horaEntrevista: '10:00',
      reunionInicioEn: null,
      reunionFinEn: null,
      resultadoProceso: 'Desistió',
      motivoCierre: 'El candidato rechazó la entrevista',
      confirmacion: 'rechazada',
      responsableId: EVALUADORA.id,
    }));
    renderEn(<SolicitudDetallePage />, ruta);

    expect(await screen.findByText('No realizada')).toBeInTheDocument();
    expect(screen.getByText(/no se realizó/i)).toBeInTheDocument();
  });

  it('tolera una etapa guardada que el frontend no reconoce', async () => {
    api.obtener.mockResolvedValue(solicitud({
      etapaPlanner: 'Etapa vieja' as never,
      fechaEntrevista: null,
      horaEntrevista: null,
      responsableId: EVALUADORA.id,
    }));
    renderEn(<SolicitudDetallePage />, ruta);

    expect(await screen.findByText(/no es reconocida/i)).toBeInTheDocument();
  });

  it('el evaluador solo ve Resumen y Evaluación', async () => {
    renderEn(<SolicitudDetallePage />, { ...ruta, rol: 'evaluador' });
    expect(await screen.findByRole('tab', { name: 'Resumen' })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Evaluación' })).toBeInTheDocument();
    expect(screen.queryByRole('tab', { name: 'Historial' })).not.toBeInTheDocument();
    expect(screen.queryByRole('tab', { name: 'Comunicaciones' })).not.toBeInTheDocument();
  });

  it('no ofrece volver a Pendiente cuando la etapa ya avanzó', async () => {
    api.obtener.mockResolvedValue(solicitud({
      estado: 'En proceso',
      etapaPlanner: 'Entrevista Realizada',
      responsableId: EVALUADORA.id,
      responsableNombre: EVALUADORA.nombre,
    }));
    renderEn(<SolicitudDetallePage />, ruta);
    expect(await screen.findByRole('heading', { name: 'Pedro Ficticio' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Volver a Pendiente' })).not.toBeInTheDocument();
  });

  it('guarda responsable y observaciones', async () => {
    api.obtener.mockResolvedValue(solicitud());
    api.actualizar.mockResolvedValue(solicitud({ responsableNombre: EVALUADORA.nombre }));
    renderEn(<SolicitudDetallePage />, ruta);
    const u = userEvent.setup();
    await screen.findByRole('option', { name: 'Elena Evaluadora' });
    await u.selectOptions(screen.getByLabelText('Responsable'), EVALUADORA.id);
    await u.click(screen.getByRole('button', { name: 'Guardar cambios' }));
    await waitFor(() => expect(api.actualizar).toHaveBeenCalledWith('s1', { responsableId: EVALUADORA.id, observaciones: '' }));
  });

  it('marca la etapa actual y el avance del proceso', async () => {
    api.obtener.mockResolvedValue(solicitud({
      estado: 'En proceso',
      etapaPlanner: 'Entrevista Agendada',
      fechaEntrevista: '2026-11-20',
      horaEntrevista: '10:30',
      transcriptStatus: 'disponible',
    }));
    renderEn(<SolicitudDetallePage />, ruta);
    const etapas = await screen.findByRole('list', { name: 'Etapas del proceso' });
    expect(within(etapas).getByText('Entrevista Agendada').closest('li')).toHaveAttribute('aria-current', 'step');
    expect(screen.getByRole('progressbar', { name: 'Avance del proceso' })).toHaveAttribute('aria-valuenow', '2');
    expect(within(etapas).queryByText(/nov 2026/)).not.toBeInTheDocument();
    expect(within(etapas).queryByText(/Transcripción/)).not.toBeInTheDocument();
  });

  it('registra la confirmación del candidato', async () => {
    const agendada = solicitud({
      estado: 'En proceso',
      etapaPlanner: 'Entrevista Agendada',
      fechaEntrevista: '2026-11-20',
      horaEntrevista: '10:30',
    });
    api.obtener.mockResolvedValue(agendada);
    api.marcarConfirmacion.mockResolvedValue({ ...agendada, confirmacion: 'confirmada' });
    renderEn(<SolicitudDetallePage />, { ...ruta, rol: 'analista' });

    expect(await screen.findByText('Sin confirmar')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Confirmada' }));

    await waitFor(() => expect(api.marcarConfirmacion).toHaveBeenCalledWith('s1', 'confirmada'));
    expect(await screen.findByText('Confirmación registrada.')).toBeInTheDocument();
  });

  it('el evaluador puede cambiar la confirmación de su entrevista', async () => {
    api.obtener.mockResolvedValue(solicitud({
      estado: 'En proceso',
      etapaPlanner: 'Entrevista Agendada',
      fechaEntrevista: '2026-11-20',
      horaEntrevista: '10:30',
      confirmacion: 'confirmada',
    }));
    renderEn(<SolicitudDetallePage />, { ...ruta, rol: 'evaluador' });

    expect(await screen.findByText('Confirmada')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'No puede asistir' })).toBeInTheDocument();
  });

  it('pide un motivo de al menos 5 caracteres al cerrar', async () => {
    renderEn(<SolicitudDetallePage />, { ...ruta, rol: 'analista' });
    await userEvent.click(await screen.findByText('Cerrar proceso', { selector: 'summary' }));
    await userEvent.selectOptions(screen.getByLabelText(/Resultado/), 'Desistió');
    await userEvent.type(screen.getByLabelText(/Motivo/), 'no s');
    await userEvent.click(screen.getByRole('button', { name: 'Cerrar proceso' }));

    expect(await screen.findByText('Explica el motivo del cierre (mínimo 5 caracteres).')).toBeInTheDocument();
    expect(api.cerrar).not.toHaveBeenCalled();
  });

  it('muestra el error específico que devuelve el backend al cerrar', async () => {
    api.cerrar.mockRejectedValueOnce(new ErrorApi(400, 'Datos inválidos', {
      motivo: 'Explica el motivo del cierre',
    }));
    renderEn(<SolicitudDetallePage />, { ...ruta, rol: 'analista' });
    await userEvent.click(await screen.findByText('Cerrar proceso', { selector: 'summary' }));
    await userEvent.selectOptions(screen.getByLabelText(/Resultado/), 'Desistió');
    await userEvent.type(screen.getByLabelText(/Motivo/), 'El candidato no pudo continuar');
    await userEvent.click(screen.getByRole('button', { name: 'Cerrar proceso' }));

    expect(await screen.findByText('Explica el motivo del cierre')).toBeInTheDocument();
  });

  it('muestra el bloqueo por evaluación pendiente al cerrar como rechazo', async () => {
    api.cerrar.mockRejectedValueOnce(new ErrorApi(409, 'Completa la evaluación antes de cerrar con resultado'));
    renderEn(<SolicitudDetallePage />, { ...ruta, rol: 'analista' });
    await userEvent.click(await screen.findByText('Cerrar proceso', { selector: 'summary' }));
    await userEvent.selectOptions(screen.getByLabelText(/Resultado/), 'Rechazado');
    await userEvent.type(screen.getByLabelText(/Motivo/), 'No cumple el perfil');
    await userEvent.click(screen.getByRole('button', { name: 'Cerrar proceso' }));

    expect(await screen.findByText('Completa la evaluación antes de cerrar con resultado')).toBeInTheDocument();
  });

  it('muestra el historial con actor y detalle del cambio', async () => {    api.eventos.mockResolvedValue([
      {
        id: 'a1',
        actorId: 'u1',
        actorNombre: 'Ana Analista',
        actorRol: 'analista',
        entidad: 'solicitud',
        entidadId: 's1',
        accion: 'estado_cambiado',
        datos: { estado: 'En proceso' },
        creadoEn: '2026-11-23T10:30:00Z',
      },
    ]);
    renderEn(<SolicitudDetallePage />, ruta);
    await userEvent.click(await screen.findByRole('tab', { name: 'Historial' }));
    expect(await screen.findByText('Estado cambiado')).toBeInTheDocument();
    expect(screen.getByText(/Ana Analista/)).toBeInTheDocument();
    expect(screen.getByText('Nuevo estado: En proceso')).toBeInTheDocument();
  });

  it('cambia entre resumen, evaluación, historial y comunicaciones', async () => {
    renderEn(<SolicitudDetallePage />, ruta);
    const u = userEvent.setup();
    await u.click(await screen.findByRole('tab', { name: 'Evaluación' }));
    expect(await screen.findByRole('heading', { name: 'Evaluación' })).toBeInTheDocument();
    await u.click(screen.getByRole('tab', { name: 'Comunicaciones' }));
    expect(await screen.findByRole('heading', { name: 'Comunicaciones' })).toBeInTheDocument();
  });

  it('explica el error de correo y permite reenviarlo', async () => {
    notificaciones.listar.mockResolvedValue([mensaje()]);
    renderEn(<SolicitudDetallePage />, { ...ruta, rol: 'analista' });
    const u = userEvent.setup();
    await u.click(await screen.findByRole('tab', { name: /Comunicaciones/ }));
    expect(await screen.findByText(/No se pudo conectar con Brevo/)).toBeInTheDocument();
    expect(screen.getByText(/Intentos: 5\/5/)).toBeInTheDocument();
    await u.click(screen.getByRole('button', { name: 'Reintentar envío a ana@correo.test' }));
    await waitFor(() => expect(notificaciones.reenviar).toHaveBeenCalledWith('m1'));
    expect(await screen.findByText(/Envío encolado/)).toBeInTheDocument();
  });

  it('avisa cuando no se pudieron cargar las comunicaciones', async () => {
    notificaciones.listar.mockRejectedValue(new Error('No se pudo conectar'));
    renderEn(<SolicitudDetallePage />, ruta);
    const u = userEvent.setup();
    await u.click(await screen.findByRole('tab', { name: /Comunicaciones/ }));
    expect(await screen.findByRole('alert')).toHaveTextContent('No se pudo conectar');
    expect(screen.queryByText('Sin mensajes.')).not.toBeInTheDocument();
  });

  it('reintenta todos los correos con error', async () => {
    notificaciones.listar.mockResolvedValue([
      mensaje({ id: 'm1' }),
      mensaje({ id: 'm2', destinatario: 'otro@correo.test' }),
    ]);
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    renderEn(<SolicitudDetallePage />, { ...ruta, rol: 'analista' });
    const u = userEvent.setup();
    await u.click(await screen.findByRole('tab', { name: /Comunicaciones/ }));
    await u.click(await screen.findByRole('button', { name: 'Reintentar los 2' }));
    await waitFor(() => expect(notificaciones.reenviar).toHaveBeenCalledTimes(2));
  });

  it('no edita una solicitud finalizada', async () => {
    api.obtener.mockResolvedValue(solicitud({ estado: 'Finalizada' }));
    renderEn(<SolicitudDetallePage />, ruta);
    expect(await screen.findByRole('heading', { name: 'Pedro Ficticio' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Marcar/ })).not.toBeInTheDocument();
  });

  it('jefatura solo consulta', async () => {
    renderEn(<SolicitudDetallePage />, { ...ruta, rol: 'jefatura' });
    expect(await screen.findByRole('heading', { name: 'Pedro Ficticio' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Guardar cambios' })).not.toBeInTheDocument();
  });

  it('permite al evaluador ver documentos y subir su entrevista', async () => {
    renderEn(<SolicitudDetallePage />, { ...ruta, rol: 'evaluador' });
    expect(await screen.findByText('Documentos')).toBeInTheDocument();
    expect(screen.getAllByText('Subir')).toHaveLength(1);
  });

  it('muestra el checklist de documentos del proceso', async () => {
    documentos.listar.mockResolvedValue([
      {
        id: 'd1',
        solicitudId: 's1',
        tipo: 'cv',
        nombreOriginal: 'cv-pedro.pdf',
        mime: 'application/pdf',
        bytes: 10,
        url: null,
        proveedor: 'base',
        itemId: null,
        creadoEn: '2026-11-20T00:00:00Z',
      },
    ]);
    renderEn(<SolicitudDetallePage />, ruta);
    expect(await screen.findByText('Documentos')).toBeInTheDocument();
    expect(screen.getByTitle('cv-pedro.pdf')).toBeInTheDocument();
    expect(screen.getByText('Ver')).toBeInTheDocument();
    expect(screen.getAllByText('Subir')).toHaveLength(2);
  });
});
