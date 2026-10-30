import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { CANDIDATO, renderEn } from '../test/utils';
import { CandidatosPage } from './CandidatosPage';

const api = vi.hoisted(() => ({
  listar: vi.fn(),
  obtener: vi.fn(),
  crear: vi.fn(),
  actualizar: vi.fn(),
}));

vi.mock('../api/candidatos', () => ({ apiCandidatos: api }));

beforeEach(() => {
  vi.clearAllMocks();
  api.listar.mockResolvedValue([CANDIDATO]);
});

describe('CandidatosPage', () => {
  it('lista los candidatos con sus datos y el enlace de edición', async () => {
    renderEn(<CandidatosPage />, { ruta: '/candidatos' });

    expect(await screen.findByText('Pedro Ficticio')).toBeInTheDocument();
    expect(screen.getByText('1 candidato')).toBeInTheDocument();
    const tabla = screen.getByRole('table');
    expect(within(tabla).getByText('pedro@correo.test')).toBeInTheDocument();
    expect(within(tabla).getByText('+56 9 1111 1111')).toBeInTheDocument();
    expect(within(tabla).getByText('Operador de planta')).toBeInTheDocument();
    expect(within(tabla).getByText('Operativo')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Editar' })).toHaveAttribute('href', `/candidatos/${CANDIDATO.id}`);
    expect(screen.getByRole('button', { name: 'Registrar candidato' })).toBeInTheDocument();
  });

  it('busca por nombre o correo en la URL', async () => {
    api.listar.mockResolvedValue([]);
    renderEn(<CandidatosPage />, { ruta: '/candidatos' });

    await userEvent.type(screen.getByLabelText('Buscar candidato'), 'pedro');
    await waitFor(() => expect(api.listar).toHaveBeenLastCalledWith('pedro'));
    expect(await screen.findByText('No hay candidatos que coincidan con la búsqueda.')).toBeInTheDocument();
  });

  it('usa el filtro inicial de la URL', async () => {
    api.listar.mockResolvedValue([]);
    renderEn(<CandidatosPage />, { ruta: '/candidatos?q=maria' });

    await waitFor(() => expect(api.listar).toHaveBeenCalledWith('maria'));
    expect(screen.getByLabelText('Buscar candidato')).toHaveValue('maria');
  });

  it('muestra el estado vacío sin búsqueda', async () => {
    api.listar.mockResolvedValue([]);
    renderEn(<CandidatosPage />, { ruta: '/candidatos' });
    expect(await screen.findByText('Aún no hay candidatos registrados.')).toBeInTheDocument();
  });

  it('muestra el error y permite reintentar', async () => {
    api.listar.mockRejectedValueOnce(new Error('No se pudo conectar con el servidor')).mockResolvedValue([CANDIDATO]);
    renderEn(<CandidatosPage />, { ruta: '/candidatos' });

    expect(await screen.findByRole('alert')).toHaveTextContent('No se pudo conectar');
    await userEvent.click(screen.getByRole('button', { name: 'Reintentar' }));
    expect(await screen.findByText('Pedro Ficticio')).toBeInTheDocument();
  });

  it('oculta crear y editar a quien no tiene permisos', async () => {
    renderEn(<CandidatosPage />, { ruta: '/candidatos', rol: 'jefatura' });

    expect(await screen.findByText('Pedro Ficticio')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Registrar candidato' })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Editar' })).not.toBeInTheDocument();
  });
});
