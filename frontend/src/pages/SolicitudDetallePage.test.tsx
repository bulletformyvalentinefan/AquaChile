import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { EVALUADORA, renderEn, solicitud } from '../test/utils';
import { SolicitudDetallePage } from './SolicitudDetallePage';

const api = vi.hoisted(() => ({ obtener: vi.fn(), cambiarEstado: vi.fn(), actualizar: vi.fn() }));
const usuarios = vi.hoisted(() => ({ listar: vi.fn() }));
const evaluaciones = vi.hoisted(() => ({ listarPorSolicitud: vi.fn(), crear: vi.fn(), actualizar: vi.fn() }));
const notificaciones = vi.hoisted(() => ({ listar: vi.fn() }));
vi.mock('../api/solicitudes', () => ({ apiSolicitudes: api }));
vi.mock('../api/usuarios', () => ({ apiUsuarios: usuarios }));
vi.mock('../api/evaluaciones', () => ({ apiEvaluaciones: evaluaciones }));
vi.mock('../api/notificaciones', () => ({ apiNotificaciones: notificaciones }));

const ruta = { ruta: '/x/s1', patron: '/x/:id' };
beforeEach(() => {
  vi.clearAllMocks();
  api.obtener.mockResolvedValue(solicitud({ responsableId: EVALUADORA.id, responsableNombre: EVALUADORA.nombre }));
  api.cambiarEstado.mockResolvedValue(solicitud({ estado: 'En proceso' }));
  usuarios.listar.mockResolvedValue([EVALUADORA]);
  evaluaciones.listarPorSolicitud.mockResolvedValue([]);
  notificaciones.listar.mockResolvedValue([]);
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
    expect(await screen.findByText(/Para finalizar la solicitud/)).toBeInTheDocument();
  });

  it('guarda responsable y observaciones', async () => {
    api.obtener.mockResolvedValue(solicitud());
    api.actualizar.mockResolvedValue(solicitud({ responsableNombre: EVALUADORA.nombre }));
    renderEn(<SolicitudDetallePage />, ruta);
    const u = userEvent.setup();
    await screen.findByRole('option', { name: 'Elena Evaluadora' });
    await u.selectOptions(screen.getByLabelText('Responsable'), EVALUADORA.id);
    await u.click(screen.getByRole('button', { name: 'Guardar Cambios' }));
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
    expect(within(etapas).getByText(/nov 2026/)).toBeInTheDocument();
  });

  it('cambia entre resumen, evaluación y comunicaciones', async () => {
    renderEn(<SolicitudDetallePage />, ruta);
    const u = userEvent.setup();
    await u.click(await screen.findByRole('tab', { name: 'Evaluación' }));
    expect(await screen.findByRole('heading', { name: 'Evaluación' })).toBeInTheDocument();
    await u.click(screen.getByRole('tab', { name: 'Comunicaciones' }));
    expect(await screen.findByRole('heading', { name: 'Comunicaciones' })).toBeInTheDocument();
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
    expect(screen.queryByRole('button', { name: 'Guardar Cambios' })).not.toBeInTheDocument();
  });
});
