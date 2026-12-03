import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ErrorApi } from '../api/cliente';
import { postulacion, renderEn } from '../test/utils';
import { InicioPage } from './InicioPage';

const dashboard = vi.hoisted(() => ({ obtener: vi.fn() }));
const postulaciones = vi.hoisted(() => ({ listar: vi.fn() }));
vi.mock('../api/dashboard', () => ({ apiDashboard: dashboard }));
vi.mock('../api/postulaciones', () => ({ apiPostulaciones: postulaciones }));

const global = {
  alcance: 'global' as const,
  indicadores: {
    nuevasPostulaciones: 3,
    sinResponsable: 2,
    entrevistasHoy: 1,
    estancadas: 4,
  },
};

beforeEach(() => {
  vi.clearAllMocks();
  dashboard.obtener.mockResolvedValue(global);
  postulaciones.listar.mockResolvedValue([
    postulacion(),
    postulacion({ id: 'p2', nombre: 'María Ejemplo', cargo: 'Analista de calidad' }),
  ]);
});

describe('InicioPage', () => {
  it('muestra solo las tarjetas operativas del rol y las postulaciones por triar', async () => {
    renderEn(<InicioPage />, { ruta: '/panel' });

    expect(await screen.findByText('Nuevas solicitudes hoy')).toBeInTheDocument();
    expect(screen.getByText('Sin responsable')).toBeInTheDocument();
    expect(screen.getByText('Entrevistas hoy')).toBeInTheDocument();
    expect(screen.getByText('Requiere tu atención')).toBeInTheDocument();
    expect(screen.getByText('Solicitudes sin evaluador asignado')).toBeInTheDocument();
    expect(screen.getByText('Solicitudes estancadas 7+ días')).toBeInTheDocument();
    expect(screen.getByText('Postulaciones pendientes')).toBeInTheDocument();
    expect(screen.getByText('Camila Rojas')).toBeInTheDocument();
    expect(postulaciones.listar).toHaveBeenCalledWith('Pendiente', { limit: 5 });

    expect(screen.queryByText('Cargos con más postulaciones nuevas')).not.toBeInTheDocument();
    expect(screen.queryByText('Resultados del proceso')).not.toBeInTheDocument();
    expect(screen.queryByText('Confirmaciones pendientes')).not.toBeInTheDocument();
    expect(screen.queryByText('Candidatos Registrados')).not.toBeInTheDocument();
    expect(screen.queryByText('Evaluaciones Completadas')).not.toBeInTheDocument();
    expect(screen.queryByText('Solicitudes En Proceso')).not.toBeInTheDocument();
  });

  it('actualiza también la lista de postulaciones pendientes', async () => {
    renderEn(<InicioPage />, { ruta: '/panel' });
    await screen.findByText('Camila Rojas');
    expect(postulaciones.listar).toHaveBeenCalledTimes(1);

    await userEvent.click(screen.getByRole('button', { name: 'Actualizar' }));
    await waitFor(() => expect(postulaciones.listar).toHaveBeenCalledTimes(2));
  });

  it('no inventa métricas si el dashboard falla', async () => {    dashboard.obtener.mockRejectedValueOnce(new ErrorApi(500, 'No se pudo cargar el dashboard'));
    renderEn(<InicioPage />);
    expect(await screen.findByText('No se pudo cargar el dashboard')).toBeInTheDocument();
    expect(screen.getAllByText('—')).toHaveLength(3);
    expect(screen.queryByText('0')).not.toBeInTheDocument();
    expect(screen.queryByText('Postulaciones pendientes por triar')).not.toBeInTheDocument();
  });

  it('limita el panel del evaluador a sus casos y muestra su agenda', async () => {
    dashboard.obtener.mockResolvedValue({
      alcance: 'asignado',
      indicadores: {
        evaluacionesPendientes: 2,
        entrevistasHoy: 1,
        confirmacionesPendientes: 1,
        estancadas: 0,
        agenda: [
          {
            id: 's1',
            candidatoNombre: 'Pedro Ficticio',
            cargo: 'Operador de planta',
            fecha: '2026-11-25',
            hora: '10:00',
            confirmacion: 'pendiente',
          },
        ],
      },
    });
    renderEn(<InicioPage />, { rol: 'evaluador' });

    expect(await screen.findByText('Evaluaciones pendientes')).toBeInTheDocument();
    expect(screen.getByText('Mi agenda')).toBeInTheDocument();
    expect(screen.getByText('Pedro Ficticio')).toBeInTheDocument();
    expect(screen.getByText('Sin confirmar')).toBeInTheDocument();
    expect(screen.queryByText('Cargos con más postulaciones nuevas')).not.toBeInTheDocument();
    expect(screen.queryByText('Mis casos estancados 7+ días')).not.toBeInTheDocument();
    expect(postulaciones.listar).not.toHaveBeenCalled();
  });

  it('muestra a jefatura solo sus requisiciones y postulaciones nuevas', async () => {
    dashboard.obtener.mockResolvedValue({
      alcance: 'jefatura',
      indicadores: {
        requisicionesEnRevision: 1,
        publicadas: 0,
        postulacionesNuevas: 2,
        cargosNuevos: [{ cargo: 'Operador de planta', total: 2 }],
      },
      requisiciones: {
        total: 1,
        enRevision: 1,
        publicadas: 0,
        cerradas: 0,
        items: [
          {
            id: 'e1',
            codigo: 'REQ-1',
            titulo: 'Operador de planta',
            cargo: 'Operador',
            estado: 'borrador',
            creadoEn: '2026-11-20',
            postulacionesNuevas: 2,
          },
        ],
      },
    });
    renderEn(<InicioPage />, { rol: 'jefatura' });

    expect(await screen.findByText('Esperando revisión')).toBeInTheDocument();
    expect(screen.getByText('Mis requisiciones')).toBeInTheDocument();
    expect(screen.getByText('REQ-1')).toBeInTheDocument();
    expect(screen.getByText('Cargos con postulaciones nuevas')).toBeInTheDocument();
    expect(screen.queryByText('Resumen General')).not.toBeInTheDocument();
    expect(screen.queryByText('Candidatos Registrados')).not.toBeInTheDocument();
    expect(postulaciones.listar).not.toHaveBeenCalled();
  });

  it('permite reintentar la carga de postulaciones', async () => {
    postulaciones.listar.mockRejectedValueOnce(new ErrorApi(500, 'Sin postulaciones')).mockResolvedValue([postulacion()]);
    renderEn(<InicioPage />, { ruta: '/panel' });
    expect(await screen.findByText('Sin postulaciones')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Reintentar' }));
    expect(await screen.findByText('Camila Rojas')).toBeInTheDocument();
  });
});
