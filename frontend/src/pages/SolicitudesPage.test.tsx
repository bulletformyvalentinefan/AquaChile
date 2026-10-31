import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { EVALUADORA, renderEn, solicitud } from '../test/utils';
import { SolicitudesPage } from './SolicitudesPage';

const api = vi.hoisted(() => ({ listar: vi.fn() }));
const usuarios = vi.hoisted(() => ({ listar: vi.fn() }));
vi.mock('../api/solicitudes', () => ({ apiSolicitudes: api }));
vi.mock('../api/usuarios', () => ({ apiUsuarios: usuarios }));

beforeEach(() => {
  vi.clearAllMocks();
  api.listar.mockResolvedValue([solicitud(), solicitud({ id: 's2', candidatoNombre: 'María Ejemplo', estado: 'Finalizada' })]);
  usuarios.listar.mockResolvedValue([EVALUADORA]);
});

describe('SolicitudesPage', () => {
  it('muestra el listado con estado y enlace al detalle', async () => {
    renderEn(<SolicitudesPage />, { ruta: '/solicitudes' });

    expect(screen.getByRole('heading', { name: 'Solicitudes de evaluación' })).toBeInTheDocument();
    expect(await screen.findByText('2 solicitudes')).toBeInTheDocument();
    expect(within(screen.getByRole('table')).getByText('Finalizada')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Pedro Ficticio' })).toHaveAttribute('href', '/solicitudes/s1');
  });

  it('envía el filtro de estado a la API', async () => {
    renderEn(<SolicitudesPage />, { ruta: '/solicitudes' });

    await screen.findByText('2 solicitudes');
    await userEvent.selectOptions(screen.getByLabelText('Filtrar por estado'), 'En proceso');
    await waitFor(() => expect(api.listar).toHaveBeenLastCalledWith(expect.objectContaining({ estado: 'En proceso' })));
  });

  it('muestra el estado vacío', async () => {
    api.listar.mockResolvedValue([]);
    renderEn(<SolicitudesPage />, { ruta: '/solicitudes' });

    expect(await screen.findByText('Aún no hay solicitudes.')).toBeInTheDocument();
  });

  it('muestra el error y permite reintentar', async () => {
    api.listar.mockRejectedValueOnce(new Error('No se pudo conectar con el servidor')).mockResolvedValue([solicitud()]);
    renderEn(<SolicitudesPage />, { ruta: '/solicitudes' });

    expect(await screen.findByRole('alert')).toHaveTextContent('No se pudo conectar');
    await userEvent.click(screen.getByRole('button', { name: 'Reintentar' }));
    expect(await screen.findByText('Pedro Ficticio')).toBeInTheDocument();
  });
});
