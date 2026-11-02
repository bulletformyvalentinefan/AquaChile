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
  it('muestra los indicadores', async () => {
    renderEn(<InicioPage />, { ruta: '/panel' });
    expect(screen.getByRole('heading', { name: 'Inicio' })).toBeInTheDocument();
    expect(await screen.findByText('Candidatos registrados')).toBeInTheDocument();
    expect(screen.getByText('6')).toBeInTheDocument();
  });

  it('muestra solo cinco solicitudes', async () => {
    solicitudes.listar.mockResolvedValue(Array.from({ length: 6 }, (_, i) => solicitud({ id: `s${i + 1}`, candidatoNombre: `Candidato ${i + 1}` })));
    renderEn(<InicioPage />, { ruta: '/panel' });
    expect(await screen.findByText('Candidato 1')).toBeInTheDocument();
    expect(screen.getByText('Candidato 5')).toBeInTheDocument();
    expect(screen.queryByText('Candidato 6')).not.toBeInTheDocument();
    expect(solicitudes.listar).toHaveBeenCalledWith({ limit: 5 });
  });

  it('muestra el estado vacío', async () => {
    renderEn(<InicioPage />, { ruta: '/panel' });
    expect(await screen.findByText('Aún no hay solicitudes.')).toBeInTheDocument();
  });

  it('muestra el error del dashboard', async () => {
    dashboard.obtener.mockRejectedValue(new ErrorApi(500, 'No se pudo cargar el dashboard'));
    renderEn(<InicioPage />, { ruta: '/panel' });
    expect(await screen.findByText('No se pudo cargar el dashboard')).toBeInTheDocument();
    expect(screen.getAllByText('—')).toHaveLength(4);
    expect(screen.queryByText('0')).not.toBeInTheDocument();
  });

  it('muestra carga y luego ceros reales', async () => {
    dashboard.obtener.mockResolvedValue({ totalCandidatos: 0, pendientes: 0, enProceso: 0, finalizadas: 0 });
    renderEn(<InicioPage />);
    expect(screen.getAllByText('…')).toHaveLength(4);
    expect(await screen.findAllByText('0')).toHaveLength(4);
    expect(screen.queryByText('—')).not.toBeInTheDocument();
  });

  it('muestra datos ausentes y recupera indicadores después de reintentar', async () => {
    dashboard.obtener.mockRejectedValueOnce(new Error('Fallo temporal'));
    renderEn(<InicioPage />);
    expect(await screen.findAllByText('—')).toHaveLength(4);
    await userEvent.click(screen.getByRole('button', { name: 'Reintentar' }));
    expect(await screen.findByText('6')).toBeInTheDocument();
    expect(screen.queryByText('—')).not.toBeInTheDocument();
  });

  it('no inventa métricas si la respuesta no contiene indicadores', async () => {
    dashboard.obtener.mockResolvedValue(null);
    renderEn(<InicioPage />);
    expect(await screen.findAllByText('—')).toHaveLength(4);
    expect(screen.queryByText('0')).not.toBeInTheDocument();
  });

  it('permite reintentar las solicitudes', async () => {
    solicitudes.listar.mockRejectedValueOnce(new ErrorApi(500, 'Sin solicitudes')).mockResolvedValue([solicitud()]);
    renderEn(<InicioPage />, { ruta: '/panel' });
    expect(await screen.findByText('Sin solicitudes')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Reintentar' }));
    expect(await screen.findByText('Pedro Ficticio')).toBeInTheDocument();
  });
});
