import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { CANDIDATO, renderEn } from '../test/utils';
import { CandidatosPage } from './CandidatosPage';

const api = vi.hoisted(() => ({ listar: vi.fn() }));
vi.mock('../api/candidatos', () => ({ apiCandidatos: api }));

beforeEach(() => {
  vi.clearAllMocks();
  api.listar.mockResolvedValue([CANDIDATO]);
});

describe('CandidatosPage', () => {
  it('navega las páginas y vuelve a la primera al buscar', async () => {
    api.listar.mockResolvedValue(Array.from({ length: 50 }, (_, i) => ({ ...CANDIDATO, id: String(i) })));
    renderEn(<CandidatosPage />);
    await screen.findAllByText('Pedro Ficticio');
    await userEvent.click(screen.getByRole('button', { name: 'Siguiente' }));
    await waitFor(() => expect(api.listar).toHaveBeenLastCalledWith('', { limit: 50, offset: 50 }));
    await userEvent.type(screen.getByLabelText('Buscar candidato'), 'pedro');
    await waitFor(() => expect(api.listar).toHaveBeenLastCalledWith('pedro', { limit: 50, offset: 0 }));
  });
  it('muestra el título, los datos y la edición', async () => {
    renderEn(<CandidatosPage />, { ruta: '/candidatos' });
    expect(screen.getByRole('heading', { name: 'Candidatos' })).toBeInTheDocument();
    expect(await screen.findByText('Pedro Ficticio')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Editar' })).toHaveAttribute('href', `/candidatos/${CANDIDATO.id}`);
    expect(screen.getByRole('button', { name: 'Registrar candidato' })).toBeInTheDocument();
  });

  it('muestra el estado vacío', async () => {
    api.listar.mockResolvedValue([]);
    renderEn(<CandidatosPage />, { ruta: '/candidatos' });
    expect(await screen.findByText('Aún no hay candidatos registrados.')).toBeInTheDocument();
  });

  it('busca por nombre o correo', async () => {
    api.listar.mockResolvedValue([]);
    renderEn(<CandidatosPage />, { ruta: '/candidatos' });
    await userEvent.type(screen.getByLabelText('Buscar candidato'), 'pedro');
    await waitFor(() => expect(api.listar).toHaveBeenLastCalledWith('pedro', { limit: 50, offset: 0 }));
  });

  it('muestra el error y permite reintentar', async () => {
    api.listar.mockRejectedValueOnce(new Error('No se pudo conectar')).mockResolvedValue([CANDIDATO]);
    renderEn(<CandidatosPage />, { ruta: '/candidatos' });
    expect(await screen.findByRole('alert')).toHaveTextContent('No se pudo conectar');
    await userEvent.click(screen.getByRole('button', { name: 'Reintentar' }));
    expect(await screen.findByText('Pedro Ficticio')).toBeInTheDocument();
  });

  it('oculta crear y editar a jefatura', async () => {
    renderEn(<CandidatosPage />, { ruta: '/candidatos', rol: 'jefatura' });
    expect(await screen.findByText('Pedro Ficticio')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Registrar candidato' })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Editar' })).not.toBeInTheDocument();
  });
});
