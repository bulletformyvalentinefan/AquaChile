import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { postulacion, renderEn } from '../test/utils';
import { PostulacionesPage } from './PostulacionesPage';

const api = vi.hoisted(() => ({ listar: vi.fn(), aceptar: vi.fn(), rechazar: vi.fn() }));
vi.mock('../api/postulaciones', () => ({ apiPostulaciones: api }));
const portal = vi.hoisted(() => ({ crearAcceso: vi.fn() }));
vi.mock('../api/portal', () => ({ apiPortal: portal }));

beforeEach(() => {
  vi.clearAllMocks();
  api.listar.mockResolvedValue([postulacion()]);
  api.aceptar.mockResolvedValue(postulacion({ estado: 'Aceptada' }));
  api.rechazar.mockResolvedValue(postulacion({ estado: 'Rechazada' }));
  portal.crearAcceso.mockResolvedValue({ token: 'token-demo', expiraEn: '2026-11-27T00:00:00Z' });
});

describe('PostulacionesPage', () => {
  it('muestra el CV y el mensaje antes de revisar', async () => {
    api.listar.mockResolvedValue([postulacion({ cvUrl: 'https://example.com/cv.pdf', mensaje: 'Experiencia en planta' })]);
    renderEn(<PostulacionesPage />);
    expect(await screen.findByRole('link', { name: 'Ver CV' })).toHaveAttribute('href', 'https://example.com/cv.pdf');
    expect(screen.getByText('Experiencia en planta')).toBeInTheDocument();
  });

  it('pagina de 50 en 50 y vuelve al revisar la última fila', async () => {
    const primera = Array.from({ length: 50 }, (_, i) => postulacion({ id: `p${i}`, nombre: `Persona ${i}` }));
    api.listar.mockImplementation((_estado, { offset }) => Promise.resolve(offset === 50 ? [postulacion()] : primera));
    renderEn(<PostulacionesPage />, { ruta: '/postulaciones' });
    expect(await screen.findByText('50 pendientes en esta página')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Siguiente' }));
    expect(await screen.findByText('Camila Rojas')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Aceptar' }));
    expect(await screen.findByText('Persona 0')).toBeInTheDocument();
  });

  it('muestra el estado vacío', async () => {
    api.listar.mockResolvedValue([]);
    renderEn(<PostulacionesPage />, { ruta: '/postulaciones' });
    expect(await screen.findByText('No hay postulaciones pendientes.')).toBeInTheDocument();
  });

  it('oculta la revisión a jefatura', () => {
    renderEn(<PostulacionesPage />, { ruta: '/postulaciones', rol: 'jefatura' });
    expect(screen.getByRole('alert')).toHaveTextContent('No tienes permisos');
    expect(api.listar).not.toHaveBeenCalled();
  });
});
