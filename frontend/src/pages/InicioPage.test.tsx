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

const global = {
  alcance: 'global' as const,
  indicadores: {
    totalCandidatos: 6, pendientes: 2, enProceso: 1, finalizadas: 3,
    postulacionesPendientes: 4, sinResponsable: 1, estancadas: 2,
    contratados: 1, rechazados: 1, desistidos: 0, sinResultado: 1,
    tiempoPromedioCierreDias: 12.5, tiempoPromedioContratacionDias: 15, tiempoPromedioEtapaDias: 3.2, postulacionesNoCumplenFiltro: 0,
  },
};

beforeEach(() => {
  vi.clearAllMocks();
  dashboard.obtener.mockResolvedValue(global);
  solicitudes.listar.mockResolvedValue([]);
});

describe('InicioPage', () => {
  it('muestra solo cinco solicitudes', async () => {
    solicitudes.listar.mockResolvedValue(Array.from({ length: 6 }, (_, i) => solicitud({ id: `s${i + 1}`, candidatoNombre: `Candidato ${i + 1}` })));
    renderEn(<InicioPage />, { ruta: '/panel' });
    expect(await screen.findByText('Candidato 1')).toBeInTheDocument();
    expect(screen.getByText('Candidato 5')).toBeInTheDocument();
    expect(screen.queryByText('Candidato 6')).not.toBeInTheDocument();
    expect(solicitudes.listar).toHaveBeenCalledWith({ limit: 5 });
  });

  it('muestra los indicadores globales', async () => {
    renderEn(<InicioPage />);
    expect(screen.getAllByText('Cargando')).toHaveLength(13);
    expect(await screen.findByText('6')).toBeInTheDocument();
    expect(screen.getByText('Postulaciones Por Triar')).toBeInTheDocument();
    expect(await screen.findByText('Aún no hay solicitudes.')).toBeInTheDocument();
  });

  it('no inventa métricas si el dashboard falla', async () => {
    dashboard.obtener.mockRejectedValueOnce(new ErrorApi(500, 'No se pudo cargar el dashboard'));
    renderEn(<InicioPage />);
    expect(await screen.findByText('No se pudo cargar el dashboard')).toBeInTheDocument();
    expect(screen.getByText('Candidatos Registrados')).toBeInTheDocument();
    expect(screen.getAllByText('—')).toHaveLength(13);
    expect(screen.queryByText('0')).not.toBeInTheDocument();
    // No se muestra como vacío lo que en realidad falló.
    expect(screen.queryByText('Aún no hay solicitudes.')).not.toBeInTheDocument();
    expect(screen.queryByText('Cargando…')).not.toBeInTheDocument();
  });

  it('permite reintentar las solicitudes', async () => {
    solicitudes.listar.mockRejectedValueOnce(new ErrorApi(500, 'Sin solicitudes')).mockResolvedValue([solicitud()]);
    renderEn(<InicioPage />, { ruta: '/panel' });
    expect(await screen.findByText('Sin solicitudes')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Reintentar' }));
    expect(await screen.findByText('Pedro Ficticio')).toBeInTheDocument();
  });

  it('limita el panel del evaluador a sus asignaciones', async () => {
    dashboard.obtener.mockResolvedValue({
      alcance: 'asignado',
      indicadores: { asignadas: 2, enProceso: 1, entrevistasSemana: 0, evaluacionesCompletadas: 1 },
    });
    renderEn(<InicioPage />, { rol: 'evaluador' });
    expect(await screen.findByText('Mis Solicitudes Asignadas')).toBeInTheDocument();
    expect(screen.getByText('Mis Solicitudes')).toBeInTheDocument();
    expect(screen.queryByText('Candidatos Registrados')).not.toBeInTheDocument();
  });

  it('muestra a jefatura sus requisiciones y el resumen anónimo', async () => {
    dashboard.obtener.mockResolvedValue({
      alcance: 'jefatura',
      indicadores: { totalCandidatos: 6, pendientes: 2, enProceso: 1, finalizadas: 3 },
      requisiciones: {
        total: 1, enRevision: 1, publicadas: 0, cerradas: 0,
        items: [{ id: 'e1', codigo: 'REQ-1', titulo: 'Operador de planta', cargo: 'Operador', estado: 'borrador', creadoEn: '2026-11-20' }],
      },
    });
    renderEn(<InicioPage />, { rol: 'jefatura' });
    expect(await screen.findByText('Mis Requisiciones')).toBeInTheDocument();
    // Los indicadores no repiten el acceso: solo navega la tabla.
    expect(screen.queryByRole('link', { name: /Total/ })).not.toBeInTheDocument();
    expect(screen.getByText('Operador de planta')).toBeInTheDocument();
    expect(screen.getByText('Resumen General')).toBeInTheDocument();
    expect(solicitudes.listar).not.toHaveBeenCalled();
  });
});
