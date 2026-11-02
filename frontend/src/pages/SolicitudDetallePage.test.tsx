import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { EVALUADORA, renderEn, solicitud } from '../test/utils';
import { SolicitudDetallePage } from './SolicitudDetallePage';

const api = vi.hoisted(() => ({ obtener: vi.fn(), cambiarEstado: vi.fn(), actualizar: vi.fn() }));
const usuarios = vi.hoisted(() => ({ listar: vi.fn() }));
const evaluaciones = vi.hoisted(() => ({ listarPorSolicitud: vi.fn(), crear: vi.fn(), actualizar: vi.fn() }));
vi.mock('../api/solicitudes', () => ({ apiSolicitudes: api }));
vi.mock('../api/usuarios', () => ({ apiUsuarios: usuarios }));
vi.mock('../api/evaluaciones', () => ({ apiEvaluaciones: evaluaciones }));

const ruta = { ruta: '/x/s1', patron: '/x/:id' };
beforeEach(() => {
  vi.clearAllMocks();
  api.obtener.mockResolvedValue(solicitud({ responsableId: EVALUADORA.id, responsableNombre: EVALUADORA.nombre }));
  api.cambiarEstado.mockResolvedValue(solicitud({ estado: 'En proceso', actualizadoEn: '2026-10-02T00:00:00Z' }));
  usuarios.listar.mockResolvedValue([EVALUADORA]);
  evaluaciones.listarPorSolicitud.mockResolvedValue([]);
});

describe('SolicitudDetallePage', () => {
  it('impide quitar al responsable mientras la solicitud está en proceso', async () => {
    api.obtener.mockResolvedValue(solicitud({ estado: 'En proceso', responsableId: EVALUADORA.id, responsableNombre: EVALUADORA.nombre }));
    renderEn(<SolicitudDetallePage />, ruta);
    const selector = await screen.findByLabelText('Responsable');
    expect(screen.getByRole('option', { name: 'Sin asignar' })).toBeDisabled();
    expect(screen.getByText('Una solicitud en proceso debe conservar un responsable.')).toBeInTheDocument();
    await userEvent.selectOptions(selector, '');
    expect(selector).toHaveValue(EVALUADORA.id);
    expect(api.actualizar).not.toHaveBeenCalled();
  });

  it('conserva visible al responsable actual aunque no esté en el catálogo de evaluadores', async () => {
    api.obtener.mockResolvedValue(solicitud({ estado: 'En proceso', responsableId: 'admin', responsableNombre: 'Administrador' }));
    renderEn(<SolicitudDetallePage />, ruta);
    expect(await screen.findByRole('option', { name: 'Administrador' })).toHaveValue('admin');
    expect(screen.getByLabelText('Responsable')).toHaveValue('admin');
  });
  it('muestra los datos y acciones', async () => {
    renderEn(<SolicitudDetallePage />, ruta);
    expect(await screen.findByRole('heading', { name: 'Pedro Ficticio' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Marcar en proceso' })).toBeInTheDocument();
  });

  it('cambia el estado', async () => {
    renderEn(<SolicitudDetallePage />, ruta);
    await userEvent.click(await screen.findByRole('button', { name: 'Marcar en proceso' }));
    expect(api.cambiarEstado).toHaveBeenCalledWith('s1', 'En proceso');
    expect(await screen.findByRole('button', { name: 'Marcar finalizada' })).toBeInTheDocument();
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
});
