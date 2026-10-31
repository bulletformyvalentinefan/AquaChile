import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ErrorApi } from '../api/cliente';
import { renderEn, solicitud } from '../test/utils';
import { InicioPage } from './InicioPage';

const dashboard = vi.hoisted(() => ({ obtener: vi.fn() }));
const solicitudes = vi.hoisted(() => ({ listar: vi.fn() }));
vi.mock('../api/dashboard', () => ({ apiDashboard: dashboard }));
vi.mock('../api/solicitudes', () => ({ apiSolicitudes: solicitudes }));

beforeEach(() => {
  vi.clearAllMocks();
  dashboard.obtener.mockResolvedValue({ totalCandidatos: 6, pendientes: 2, enProceso: 1, finalizadas: 3 });
  solicitudes.listar.mockResolvedValue([]);
});

describe('InicioPage', () => {
  it('muestra los indicadores del proceso', async () => {
    renderEn(<InicioPage />, { ruta: '/' });
    expect(screen.getByRole('heading', { name: 'Inicio' })).toBeInTheDocument();
    expect(await screen.findByText('Candidatos registrados')).toBeInTheDocument();
    expect(screen.getByText('6')).toBeInTheDocument();
    expect(screen.getByText('Solicitudes pendientes')).toBeInTheDocument();
  });

  it('muestra solo las cinco últimas solicitudes', async () => {
    const seis = Array.from({ length: 6 }, (_, i) => solicitud({ id: `s${i + 1}`, candidatoNombre: `Candidato ${i + 1}` }));
    solicitudes.listar.mockResolvedValue(seis);
    renderEn(<InicioPage />, { ruta: '/' });
    expect(await screen.findByText('Candidato 1')).toBeInTheDocument();
    expect(screen.getByText('Candidato 5')).toBeInTheDocument();
    expect(screen.queryByText('Candidato 6')).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Candidato 1' })).toHaveAttribute('href', '/solicitudes/s1');
  });

  it('muestra el estado vacío de solicitudes', async () => {
    renderEn(<InicioPage />, { ruta: '/' });
    expect(await screen.findByText('Aún no hay solicitudes.')).toBeInTheDocument();
  });

  it('muestra el error de la API del dashboard', async () => {
    dashboard.obtener.mockRejectedValue(new ErrorApi(500, 'No se pudo cargar el dashboard'));
    renderEn(<InicioPage />, { ruta: '/' });
    expect(await screen.findByText('No se pudo cargar el dashboard')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Reintentar' })).toBeInTheDocument();
  });

  it('permite reintentar la carga de las últimas solicitudes', async () => {
    solicitudes.listar.mockRejectedValueOnce(new ErrorApi(500, 'No se pudieron cargar las solicitudes')).mockResolvedValue([solicitud()]);
    renderEn(<InicioPage />, { ruta: '/' });

    expect(await screen.findByText('No se pudieron cargar las solicitudes')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Reintentar' }));
    expect(await screen.findByText('Pedro Ficticio')).toBeInTheDocument();
  });
});
