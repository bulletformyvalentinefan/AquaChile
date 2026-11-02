import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { postulacion, renderEn } from '../test/utils';
import { PostulacionesPage } from './PostulacionesPage';

const api = vi.hoisted(() => ({ listar: vi.fn(), aceptar: vi.fn(), rechazar: vi.fn() }));
vi.mock('../api/postulaciones', () => ({ apiPostulaciones: api }));

beforeEach(() => {
  vi.clearAllMocks();
  api.listar.mockResolvedValue([postulacion()]);
  api.aceptar.mockResolvedValue(postulacion({ estado: 'Aceptada' }));
  api.rechazar.mockResolvedValue(postulacion({ estado: 'Rechazada' }));
});

describe('PostulacionesPage', () => {
  it('muestra el CV y el mensaje antes de revisar', async () => {
    api.listar.mockResolvedValue([postulacion({ cvUrl: 'https://example.com/cv.pdf', mensaje: 'Experiencia en planta' })]);
    renderEn(<PostulacionesPage />);
    const enlace = await screen.findByRole('link', { name: 'Ver CV' });
    expect(enlace).toHaveAttribute('href', 'https://example.com/cv.pdf');
    expect(enlace).toHaveAttribute('target', '_blank');
    expect(enlace).toHaveAttribute('rel', 'noopener noreferrer');
    expect(screen.getByText('Experiencia en planta')).toBeInTheDocument();
  });

  it.each([null, 'javascript:alert(1)', 'no es url'])('no activa un enlace de CV inválido: %s', async (cvUrl) => {
    api.listar.mockResolvedValue([postulacion({ cvUrl, mensaje: null })]);
    renderEn(<PostulacionesPage />);
    expect(await screen.findByText('Sin enlace de CV disponible')).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Ver CV' })).not.toBeInTheDocument();
    expect(screen.getByText('Sin mensaje')).toBeInTheDocument();
  });

  it('muestra las postulaciones pendientes', async () => {
    renderEn(<PostulacionesPage />, { ruta: '/postulaciones' });
    expect(screen.getByRole('heading', { name: 'Postulaciones' })).toBeInTheDocument();
    expect(await screen.findByText('Camila Rojas')).toBeInTheDocument();
    expect(api.listar).toHaveBeenCalledWith('Pendiente');
  });

  it('acepta una postulación', async () => {
    renderEn(<PostulacionesPage />, { ruta: '/postulaciones' });
    await userEvent.click(await screen.findByRole('button', { name: 'Aceptar' }));
    expect(api.aceptar).toHaveBeenCalledWith('p1');
    expect(await screen.findByText(/Postulación aceptada/)).toBeInTheDocument();
  });

  it('rechaza una postulación', async () => {
    renderEn(<PostulacionesPage />, { ruta: '/postulaciones' });
    await userEvent.click(await screen.findByRole('button', { name: 'Rechazar' }));
    expect(api.rechazar).toHaveBeenCalledWith('p1');
    expect(await screen.findByText(/Postulación rechazada/)).toBeInTheDocument();
  });

  it('muestra el estado vacío', async () => {
    api.listar.mockResolvedValue([]);
    renderEn(<PostulacionesPage />, { ruta: '/postulaciones' });
    expect(await screen.findByText('No hay postulaciones pendientes.')).toBeInTheDocument();
  });

  it('oculta la revisión a jefatura', () => {
    renderEn(<PostulacionesPage />, { ruta: '/postulaciones', rol: 'jefatura' });
    expect(screen.getByRole('alert')).toHaveTextContent('No tienes permisos');
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
  });
});
