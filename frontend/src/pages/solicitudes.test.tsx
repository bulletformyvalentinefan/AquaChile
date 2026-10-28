import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ErrorApi } from '../api/cliente';
import { CANDIDATO, EVALUADORA, renderEn, solicitud } from '../test/utils';
import { SolicitudDetallePage } from './SolicitudDetallePage';
import { SolicitudesPage } from './SolicitudesPage';
import { SolicitudNuevaPage } from './SolicitudNuevaPage';

const api = vi.hoisted(() => ({
  listar: vi.fn(),
  obtener: vi.fn(),
  crear: vi.fn(),
  actualizar: vi.fn(),
  cambiarEstado: vi.fn(),
  candidatos: vi.fn(),
  usuarios: vi.fn(),
}));

vi.mock('../api/solicitudes', () => ({
  apiSolicitudes: { listar: api.listar, obtener: api.obtener, crear: api.crear, actualizar: api.actualizar, cambiarEstado: api.cambiarEstado },
}));
vi.mock('../api/candidatos', () => ({ apiCandidatos: { listar: api.candidatos } }));
vi.mock('../api/usuarios', () => ({ apiUsuarios: { listar: api.usuarios } }));

beforeEach(() => {
  vi.clearAllMocks();
  api.candidatos.mockResolvedValue([CANDIDATO]);
  api.usuarios.mockResolvedValue([EVALUADORA]);
});

describe('SolicitudesPage', () => {
  it('lista las solicitudes con su estado y responsable', async () => {
    api.listar.mockResolvedValue([solicitud(), solicitud({ id: 's2', candidatoNombre: 'María Ejemplo', estado: 'Finalizada', responsableNombre: 'Elena Evaluadora' })]);
    renderEn(<SolicitudesPage />, { ruta: '/solicitudes' });
    expect(await screen.findByText('María Ejemplo')).toBeInTheDocument();
    expect(screen.getByText('2 solicitudes')).toBeInTheDocument();
    expect(screen.getByText('Sin asignar')).toBeInTheDocument();
    expect(within(screen.getByRole('table')).getByText('Finalizada')).toBeInTheDocument();
  });

  it('envía los filtros de la URL y los cambios a la API', async () => {
    api.listar.mockResolvedValue([]);
    renderEn(<SolicitudesPage />, { ruta: '/solicitudes?q=pedro' });
    await waitFor(() => expect(api.listar).toHaveBeenCalledWith(expect.objectContaining({ q: 'pedro', estado: '' })));
    await userEvent.selectOptions(screen.getByLabelText('Filtrar por estado'), 'En proceso');
    await waitFor(() => expect(api.listar).toHaveBeenLastCalledWith(expect.objectContaining({ q: 'pedro', estado: 'En proceso' })));
    expect(await screen.findByText(/No hay solicitudes que coincidan/)).toBeInTheDocument();
  });

  it('muestra el error y permite reintentar', async () => {
    api.listar.mockRejectedValueOnce(new Error('No se pudo conectar con el servidor')).mockResolvedValue([solicitud()]);
    renderEn(<SolicitudesPage />, { ruta: '/solicitudes' });
    expect(await screen.findByRole('alert')).toHaveTextContent('No se pudo conectar');
    await userEvent.click(screen.getByRole('button', { name: 'Reintentar' }));
    expect(await screen.findByText('Pedro Ficticio')).toBeInTheDocument();
  });
});

describe('SolicitudNuevaPage', () => {
  it('muestra errores si se envía vacío', async () => {
    renderEn(<SolicitudNuevaPage />);
    await screen.findByRole('option', { name: /Pedro Ficticio/ });
    await userEvent.click(screen.getByRole('button', { name: 'Crear solicitud' }));
    expect(screen.getByText('Selecciona un candidato')).toBeInTheDocument();
    expect(screen.getByLabelText(/Cargo/)).toHaveAttribute('aria-invalid', 'true');
    expect(api.crear).not.toHaveBeenCalled();
  });

  it('al elegir candidato propone su cargo y familia, y crea la solicitud', async () => {
    api.crear.mockResolvedValue(solicitud({ id: 'nueva' }));
    renderEn(<SolicitudNuevaPage />);
    const u = userEvent.setup();
    await u.selectOptions(await screen.findByLabelText(/Candidato/), CANDIDATO.id);
    expect(screen.getByLabelText(/Cargo/)).toHaveValue('Operador de planta');
    expect(screen.getByLabelText(/Familia de cargo/)).toHaveValue('Operativo');
    await u.selectOptions(screen.getByLabelText(/Profesional responsable/), EVALUADORA.id);
    await u.type(screen.getByLabelText(/Observaciones/), 'Prioridad alta');
    await u.click(screen.getByRole('button', { name: 'Crear solicitud' }));

    expect(await screen.findByText('Detalle abierto')).toBeInTheDocument();
    expect(api.crear).toHaveBeenCalledWith(expect.objectContaining({ candidatoId: CANDIDATO.id, responsableId: EVALUADORA.id, observaciones: 'Prioridad alta' }));
  });

  it('muestra los errores de campo que devuelve el backend', async () => {
    api.crear.mockRejectedValue(new ErrorApi(400, 'Datos inválidos', { candidatoId: 'El candidato no existe' }));
    renderEn(<SolicitudNuevaPage />);
    await userEvent.selectOptions(await screen.findByLabelText(/Candidato/), CANDIDATO.id);
    await userEvent.click(screen.getByRole('button', { name: 'Crear solicitud' }));
    expect(await screen.findByText('El candidato no existe')).toBeInTheDocument();
  });

  it('avisa si no hay candidatos registrados', async () => {
    api.candidatos.mockResolvedValue([]);
    renderEn(<SolicitudNuevaPage />);
    expect(await screen.findByText(/No hay candidatos registrados/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Crear solicitud' })).toBeDisabled();
  });
});

describe('SolicitudDetallePage', () => {
  const ruta = { ruta: '/x/s1', patron: '/x/:id' };

  it('muestra los datos y avanza el estado', async () => {
    api.obtener.mockResolvedValue(solicitud({ responsableId: EVALUADORA.id, responsableNombre: EVALUADORA.nombre }));
    api.cambiarEstado.mockResolvedValue(solicitud({ estado: 'En proceso', actualizadoEn: '2026-10-02T00:00:00Z' }));
    renderEn(<SolicitudDetallePage />, ruta);
    await userEvent.click(await screen.findByRole('button', { name: 'Marcar en proceso' }));
    expect(api.cambiarEstado).toHaveBeenCalledWith('s1', 'En proceso');
    expect(await screen.findByRole('button', { name: 'Marcar finalizada' })).toBeInTheDocument();
  });

  it('muestra el motivo si el backend rechaza el cambio', async () => {
    api.obtener.mockResolvedValue(solicitud());
    api.cambiarEstado.mockRejectedValue(new ErrorApi(409, 'Asigna un responsable antes de iniciar la evaluación'));
    renderEn(<SolicitudDetallePage />, ruta);
    await userEvent.click(await screen.findByRole('button', { name: 'Marcar en proceso' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Asigna un responsable');
  });

  it('guarda responsable y observaciones', async () => {
    api.obtener.mockResolvedValue(solicitud());
    api.actualizar.mockResolvedValue(solicitud({ responsableId: EVALUADORA.id, responsableNombre: EVALUADORA.nombre, actualizadoEn: '2026-10-03T00:00:00Z' }));
    renderEn(<SolicitudDetallePage />, ruta);
    const u = userEvent.setup();
    const guardar = await screen.findByRole('button', { name: 'Guardar cambios' });
    expect(guardar).toBeDisabled();
    await u.selectOptions(await screen.findByLabelText('Responsable'), EVALUADORA.id);
    await u.click(guardar);
    expect(api.actualizar).toHaveBeenCalledWith('s1', { responsableId: EVALUADORA.id, observaciones: '' });
  });

  it('una finalizada no se edita ni cambia de estado', async () => {
    api.obtener.mockResolvedValue(solicitud({ estado: 'Finalizada' }));
    renderEn(<SolicitudDetallePage />, ruta);
    expect(await screen.findByRole('heading', { name: 'Pedro Ficticio' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Marcar/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Guardar cambios' })).not.toBeInTheDocument();
  });

  it('respeta el rol: jefatura solo consulta', async () => {
    api.obtener.mockResolvedValue(solicitud({ responsableId: EVALUADORA.id }));
    renderEn(<SolicitudDetallePage />, { ...ruta, rol: 'jefatura' });
    await screen.findByRole('heading', { name: 'Pedro Ficticio' });
    expect(screen.queryByRole('button', { name: /Marcar/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Guardar cambios' })).not.toBeInTheDocument();
  });

  it('avisa si la solicitud no existe', async () => {
    api.obtener.mockRejectedValue(new ErrorApi(404, 'Solicitud no encontrado'));
    renderEn(<SolicitudDetallePage />, ruta);
    expect(await screen.findByRole('alert')).toHaveTextContent('Volver a solicitudes');
  });
});
