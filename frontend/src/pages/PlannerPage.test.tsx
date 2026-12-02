import { fireEvent, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { renderEn } from '../test/utils';
import { PlannerPage } from './PlannerPage';

const m365 = vi.hoisted(() => ({ tablero: vi.fn(), agendar: vi.fn(), reuniones: vi.fn() }));
const solicitudes = vi.hoisted(() => ({ moverPlanner: vi.fn(), actualizar: vi.fn(), obtener: vi.fn() }));
const usuarios = vi.hoisted(() => ({ listar: vi.fn() }));
const documentos = vi.hoisted(() => ({ listar: vi.fn() }));
const google = vi.hoisted(() => ({
  cargarGoogleCalendar: vi.fn(),
  crearEventoGoogle: vi.fn(),
  idEventoGoogle: vi.fn(),
  leerConexionGoogle: vi.fn(),
  solicitarTokenGoogle: vi.fn(),
}));
vi.mock('../api/m365', () => ({ apiM365: m365 }));
vi.mock('../api/solicitudes', () => ({ apiSolicitudes: solicitudes }));
vi.mock('../api/usuarios', () => ({ apiUsuarios: usuarios }));
vi.mock('../api/documentos', () => ({ apiDocumentos: documentos }));
vi.mock('../api/googleCalendar', () => google);

const tarea = {
  id: 't1',
  titulo: 'Pedro Ficticio - Operador',
  bucketId: 'b1',
  bucketNombre: 'Evaluación Recibida',
  porcentaje: 0,
  inicio: null,
  vencimiento: null,
  creado: '2026-11-20T00:00:00Z',
  url: 'https://planner/t1',
  solicitudId: 's1',
  candidatoNombre: 'Pedro Ficticio',
  cargo: 'Operador',
  familia: 'Operativo',
  estado: 'Pendiente' as const,
  etapaPlanner: 'Evaluación Recibida' as const,
  sharepointFolderUrl: 'https://sharepoint/pedro',
  fechaEntrevista: null,
  horaEntrevista: null,
  joinWebUrl: null,
  transcriptStatus: 'pendiente',
  informeIaEstado: 'pendiente',
  responsableId: 'u1',
  responsableNombre: 'Elena',
};

beforeEach(() => {
  vi.clearAllMocks();
  m365.tablero.mockResolvedValue({
    buckets: [
      { id: 'b1', nombre: 'Evaluación Recibida' },
      { id: 'b2', nombre: 'Entrevista Agendada' },
    ],
    tareas: [tarea],
  });
  m365.reuniones.mockResolvedValue([]);
  m365.agendar.mockResolvedValue({ solicitud: {}, joinWebUrl: 'https://teams/join' });
  solicitudes.moverPlanner.mockResolvedValue({});
  solicitudes.actualizar.mockResolvedValue({});
  solicitudes.obtener.mockResolvedValue({ id: 's1', observaciones: 'Notas', candidatoNombre: 'Pedro Ficticio' });
  documentos.listar.mockResolvedValue([]);
  usuarios.listar.mockResolvedValue([{ id: 'u1', nombre: 'Elena', correo: 'e@demo.cl', rol: 'evaluador' }]);
  google.cargarGoogleCalendar.mockResolvedValue(undefined);
  google.crearEventoGoogle.mockResolvedValue('https://calendar.google.com/event?eid=x');
  google.idEventoGoogle.mockReturnValue('ac00000000000040008000000000000001');
  google.leerConexionGoogle.mockReturnValue(null);
  google.solicitarTokenGoogle.mockResolvedValue('token');
});

describe('PlannerPage', () => {
  it('muestra un solo tablero con las tareas reales de Planner', async () => {
    renderEn(<PlannerPage />, { ruta: '/planner' });
    expect(await screen.findByText('Pedro Ficticio · Operador')).toBeInTheDocument();
    expect(screen.getByText('Evaluación Recibida')).toBeInTheDocument();
    expect(screen.getByText('Entrevista Agendada')).toBeInTheDocument();
    expect(screen.queryByText('Plan de Microsoft Planner')).not.toBeInTheDocument();
    expect(screen.queryByText('Closing')).not.toBeInTheDocument();
  });

  it('muestra de a diez tarjetas y carga diez más', async () => {
    m365.tablero.mockResolvedValue({
      buckets: [{ id: 'b1', nombre: 'Evaluación Recibida' }],
      tareas: Array.from({ length: 11 }, (_, i) => ({
        ...tarea,
        id: `t${i}`,
        solicitudId: `s${i}`,
        candidatoNombre: `Candidato ${i + 1}`,
      })),
    });
    renderEn(<PlannerPage />, { ruta: '/planner' });
    expect(await screen.findByText('Candidato 1 · Operador')).toBeInTheDocument();
    expect(screen.getByText('Candidato 10 · Operador')).toBeInTheDocument();
    expect(screen.queryByText('Candidato 11 · Operador')).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: /Ver 10 más/ }));
    expect(await screen.findByText('Candidato 11 · Operador')).toBeInTheDocument();
  });

  it('abre el detalle de la tarjeta con SharePoint y sin botones de sincronización', async () => {
    renderEn(<PlannerPage />, { ruta: '/planner' });
    await userEvent.click(await screen.findByText('Pedro Ficticio · Operador'));
    expect(screen.getByText('Carpeta')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Abrir carpeta' })).toHaveAttribute('href', 'https://sharepoint/pedro');
    expect(screen.queryByRole('button', { name: 'Sincronizar SharePoint' })).not.toBeInTheDocument();
  });

  it('permite mover una tarjeta desde el detalle sin arrastrar', async () => {
    m365.tablero.mockResolvedValue({
      buckets: [
        { id: 'b1', nombre: 'Evaluación Recibida' },
        { id: 'b2', nombre: 'Entrevista Agendada' },
        { id: 'b3', nombre: 'Entrevista Realizada' },
      ],
      tareas: [{ ...tarea, bucketNombre: 'Entrevista Agendada', etapaPlanner: 'Entrevista Agendada', fechaEntrevista: '2026-11-20' }],
    });
    renderEn(<PlannerPage />, { ruta: '/planner' });
    await userEvent.click(await screen.findByText('Pedro Ficticio · Operador'));
    await userEvent.click(screen.getByRole('button', { name: 'Entrevista Realizada' }));

    await waitFor(() => expect(solicitudes.moverPlanner).toHaveBeenCalledWith('s1', 'Entrevista Realizada', '2026-11-20'));
  });

  it('busca por nombre sin distinguir tildes', async () => {
    m365.tablero.mockResolvedValue({
      buckets: [{ id: 'b1', nombre: 'Evaluación Recibida' }],
      tareas: [{ ...tarea, id: 't2', solicitudId: 's2', candidatoNombre: 'Ana Pérez' }],
    });
    renderEn(<PlannerPage />, { ruta: '/planner' });
    expect(await screen.findByText('Ana Pérez · Operador')).toBeInTheDocument();
    await userEvent.type(screen.getByLabelText('Buscar'), 'perez');
    expect(screen.getByText('Ana Pérez · Operador')).toBeInTheDocument();
  });

  it('abre el detalle de la tarjeta con el teclado', async () => {
    renderEn(<PlannerPage />, { ruta: '/planner' });
    const tarjeta = await screen.findByRole('button', { name: 'Abrir detalle de Pedro Ficticio' });
    tarjeta.focus();
    await userEvent.keyboard('{Enter}');
    expect(screen.getByText('Carpeta')).toBeInTheDocument();
  });

  it('pide fecha y hora al mover a Entrevista Agendada y crea la reunión de Teams', async () => {
    renderEn(<PlannerPage />, { ruta: '/planner' });
    const tarjeta = (await screen.findByText('Pedro Ficticio · Operador')).closest('[draggable="true"]')!;
    fireEvent.dragStart(tarjeta, { dataTransfer: { setData: vi.fn(), effectAllowed: '' } });
    fireEvent.drop(screen.getByText('Entrevista Agendada').parentElement!, { dataTransfer: { getData: () => 't1' } });
    fireEvent.change(await screen.findByLabelText('Fecha de entrevista'), { target: { value: '2026-11-25' } });
    fireEvent.change(screen.getByLabelText('Hora de entrevista'), { target: { value: '10:00' } });
    await userEvent.click(screen.getByRole('button', { name: 'Crear reunión de Teams' }));
    await waitFor(() => expect(m365.agendar).toHaveBeenCalledWith('s1', '2026-11-25', '10:00'));
  });

  it('agrega la entrevista al Google Calendar de quien agenda', async () => {
    google.leerConexionGoogle.mockReturnValue({
      email: 'ana@demo.cl',
      resumen: 'Calendario de Ana',
      conectadoEn: '2026-11-27T00:00:00Z',
    });
    renderEn(<PlannerPage />, { ruta: '/planner' });
    const tarjeta = (await screen.findByText('Pedro Ficticio · Operador')).closest('[draggable="true"]')!;
    fireEvent.dragStart(tarjeta, { dataTransfer: { setData: vi.fn(), effectAllowed: '' } });
    fireEvent.drop(screen.getByText('Entrevista Agendada').parentElement!, { dataTransfer: { getData: () => 't1' } });
    fireEvent.change(await screen.findByLabelText('Fecha de entrevista'), { target: { value: '2026-11-25' } });
    fireEvent.change(screen.getByLabelText('Hora de entrevista'), { target: { value: '10:00' } });
    expect(screen.getByRole('checkbox', { name: /Añadir también a mi Google Calendar/ })).toBeChecked();

    await userEvent.click(screen.getByRole('button', { name: 'Crear reunión de Teams' }));

    await waitFor(() => expect(google.crearEventoGoogle).toHaveBeenCalledWith(
      expect.objectContaining({
        id: 's1',
        fecha: '2026-11-25',
        hora: '10:00',
        ubicacion: 'https://teams/join',
      }),
      'token',
    ));
    await waitFor(() => expect(solicitudes.actualizar).toHaveBeenCalledWith('s1', expect.objectContaining({
      organizadorGoogleEventUrl: 'https://calendar.google.com/event?eid=x',
      organizadorGoogleEventId: 'ac00000000000040008000000000000001',
    })));
  });

  it('el evaluador agenda la entrevista de su solicitud asignada', async () => {
    renderEn(<PlannerPage />, { ruta: '/planner', rol: 'evaluador' });
    const tarjeta = (await screen.findByText('Pedro Ficticio · Operador')).closest('[draggable="true"]')!;
    fireEvent.dragStart(tarjeta, { dataTransfer: { setData: vi.fn(), effectAllowed: '' } });
    fireEvent.drop(screen.getByText('Entrevista Agendada').parentElement!, { dataTransfer: { getData: () => 't1' } });

    fireEvent.change(await screen.findByLabelText('Fecha de entrevista'), { target: { value: '2026-11-25' } });
    fireEvent.change(screen.getByLabelText('Hora de entrevista'), { target: { value: '10:00' } });
    await userEvent.click(screen.getByRole('button', { name: 'Crear reunión de Teams' }));

    await waitFor(() => expect(m365.agendar).toHaveBeenCalledWith('s1', '2026-11-25', '10:00'));
    expect(usuarios.listar).not.toHaveBeenCalled();
  });

  it('el evaluador mueve su entrevista agendada a realizada', async () => {
    m365.tablero.mockResolvedValue({
      buckets: [
        { id: 'b1', nombre: 'Evaluación Recibida' },
        { id: 'b2', nombre: 'Entrevista Agendada' },
        { id: 'b3', nombre: 'Entrevista Realizada' },
      ],
      tareas: [{ ...tarea, bucketNombre: 'Entrevista Agendada', etapaPlanner: 'Entrevista Agendada', fechaEntrevista: '2026-11-20' }],
    });
    renderEn(<PlannerPage />, { ruta: '/planner', rol: 'evaluador' });
    const tarjeta = (await screen.findByText('Pedro Ficticio · Operador')).closest('[draggable="true"]')!;
    fireEvent.dragStart(tarjeta, { dataTransfer: { setData: vi.fn(), effectAllowed: '' } });
    fireEvent.drop(screen.getByText('Entrevista Realizada').parentElement!, { dataTransfer: { getData: () => 't1' } });

    await waitFor(() => expect(solicitudes.moverPlanner).toHaveBeenCalledWith('s1', 'Entrevista Realizada', '2026-11-20'));
  });
});
