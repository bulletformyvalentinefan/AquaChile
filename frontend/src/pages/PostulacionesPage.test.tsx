import { screen, waitFor } from '@testing-library/react';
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

  it('no activa enlaces de CV ausentes, inválidos o inseguros', async () => {
    api.listar.mockResolvedValue([null, 'javascript:alert(1)', 'no es url'].map((cvUrl, i) => postulacion({ id: `p${i}`, cvUrl, mensaje: '' })));
    renderEn(<PostulacionesPage />);
    expect(await screen.findAllByText('Sin enlace de CV disponible')).toHaveLength(3);
    expect(screen.queryByRole('link', { name: 'Ver CV' })).not.toBeInTheDocument();
    expect(screen.getAllByText('Sin mensaje')).toHaveLength(3);
  });

  it.each(['Aceptar', 'Rechazar'] as const)('pagina de 50 en 50 y vuelve al revisar la última fila: %s', async (accion) => {
    const primera = Array.from({ length: 50 }, (_, i) => postulacion({ id: `p${i}`, nombre: `Persona ${i}` }));
    api.listar.mockImplementation((_estado, { offset }) => Promise.resolve(offset === 50 ? [postulacion()] : primera));
    renderEn(<PostulacionesPage />, { ruta: '/postulaciones' });
    expect(screen.getByRole('heading', { name: 'Postulaciones' })).toBeInTheDocument();
    expect(await screen.findByText('50 pendientes en esta página')).toBeInTheDocument();
    expect(api.listar).toHaveBeenLastCalledWith('Pendiente', { limit: 50, offset: 0 });
    expect(screen.getByRole('button', { name: 'Anterior' })).toBeDisabled();
    await userEvent.click(screen.getByRole('button', { name: 'Siguiente' }));
    expect(await screen.findByText('Camila Rojas')).toBeInTheDocument();
    expect(api.listar).toHaveBeenLastCalledWith('Pendiente', { limit: 50, offset: 50 });
    expect(screen.getByText('1 pendiente en esta página')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Siguiente' })).toBeDisabled();
    await userEvent.click(screen.getByRole('button', { name: accion }));
    expect(accion === 'Aceptar' ? api.aceptar : api.rechazar).toHaveBeenCalledWith('p1');
    expect(await screen.findByText('Persona 0')).toBeInTheDocument();
    expect(api.listar).toHaveBeenLastCalledWith('Pendiente', { limit: 50, offset: 0 });
    // En la primera página se recarga sin retroceder a un offset negativo.
    await userEvent.click(screen.getAllByRole('button', { name: accion })[0]);
    await waitFor(() => expect(api.listar).toHaveBeenCalledTimes(4));
    expect(api.listar).toHaveBeenLastCalledWith('Pendiente', { limit: 50, offset: 0 });
  });

  it('muestra el estado vacío', async () => {
    api.listar.mockResolvedValue([]);
    renderEn(<PostulacionesPage />, { ruta: '/postulaciones' });
    expect(await screen.findByText('No hay postulaciones pendientes.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Siguiente' })).toBeDisabled();
  });

  it('oculta la revisión a jefatura', () => {
    renderEn(<PostulacionesPage />, { ruta: '/postulaciones', rol: 'jefatura' });
    expect(screen.getByRole('alert')).toHaveTextContent('No tienes permisos');
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
    expect(api.listar).not.toHaveBeenCalled();
  });
});
