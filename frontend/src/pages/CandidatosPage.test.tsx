import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { CANDIDATO, renderEn } from '../test/utils';
import { CandidatosPage } from './CandidatosPage';

const api = vi.hoisted(() => ({ listar: vi.fn(), eliminar: vi.fn() }));
vi.mock('../api/candidatos', () => ({ apiCandidatos: api }));

beforeEach(() => {
  vi.clearAllMocks();
  api.listar.mockResolvedValue([CANDIDATO]);
  api.eliminar.mockResolvedValue(undefined);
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
  it('muestra el estado vacío', async () => {
    api.listar.mockResolvedValue([]);
    renderEn(<CandidatosPage />, { ruta: '/candidatos' });
    expect(await screen.findByText('Aún no hay candidatos registrados.')).toBeInTheDocument();
  });

  it('reintenta la carga y recupera los candidatos con sus acciones', async () => {
    api.listar.mockRejectedValueOnce(new Error('No se pudo conectar')).mockResolvedValue([CANDIDATO]);
    renderEn(<CandidatosPage />, { ruta: '/candidatos' });
    expect(await screen.findByRole('alert')).toHaveTextContent('No se pudo conectar');
    await userEvent.click(screen.getByRole('button', { name: 'Reintentar' }));
    expect(await screen.findByText('Pedro Ficticio')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Editar' })).toHaveAttribute('href', `/candidatos/${CANDIDATO.id}/editar`);
    expect(screen.getByRole('button', { name: 'Registrar candidato' })).toBeInTheDocument();
  });

  it('oculta crear y editar a jefatura', async () => {
    renderEn(<CandidatosPage />, { ruta: '/candidatos', rol: 'jefatura' });
    expect(await screen.findByText('Pedro Ficticio')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Registrar candidato' })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Editar' })).not.toBeInTheDocument();
  });

  it('oculta eliminar a analista', async () => {
    renderEn(<CandidatosPage />, { ruta: '/candidatos', rol: 'analista' });
    await screen.findByText('Pedro Ficticio');
    expect(screen.queryByRole('button', { name: 'Eliminar' })).not.toBeInTheDocument();
  });

  it('elimina definitivamente como admin y con confirmación', async () => {
    renderEn(<CandidatosPage />, { ruta: '/candidatos' });
    await userEvent.click(await screen.findByRole('button', { name: 'Eliminar' }));
    expect(screen.getByRole('dialog', { name: 'Eliminar a Pedro Ficticio' })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Eliminar definitivamente' }));
    await waitFor(() => expect(api.eliminar).toHaveBeenCalledWith(CANDIDATO.id));
  });
});
