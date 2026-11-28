import { screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { renderEn } from '../test/utils';
import { PerfilesPage } from './PerfilesPage';

const api = vi.hoisted(() => ({
  catalogos: vi.fn(),
  perfiles: { listar: vi.fn(), crear: vi.fn(), aprobar: vi.fn() },
}));
vi.mock('../api/s1', () => ({ apiS1: api }));

beforeEach(() => {
  vi.clearAllMocks();
  api.catalogos.mockResolvedValue({ plantas: [], familias: [], cargos: [] });
  api.perfiles.listar.mockResolvedValue([]);
});

describe('PerfilesPage', () => {
  it('no muestra el vacío cuando la carga falla', async () => {
    api.perfiles.listar.mockRejectedValueOnce(new Error('No se pudo conectar'));
    renderEn(<PerfilesPage />, { ruta: '/administracion/perfiles' });
    expect(await screen.findByRole('alert')).toHaveTextContent('No se pudo conectar');
    expect(screen.queryByText('Sin perfiles.')).not.toBeInTheDocument();
  });

  it('permite crear perfiles a jefatura', async () => {
    renderEn(<PerfilesPage />, { ruta: '/administracion/perfiles', rol: 'jefatura' });
    expect(await screen.findByRole('button', { name: 'Crear perfil' })).toBeEnabled();
  });
});
