import { screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { renderEn } from '../test/utils';
import { RequisicionesPage } from './RequisicionesPage';

const api = vi.hoisted(() => ({ requisiciones: { listar: vi.fn() } }));
vi.mock('../api/s1', () => ({ apiS1: api }));

beforeEach(() => {
  vi.clearAllMocks();
  api.requisiciones.listar.mockResolvedValue([]);
});

describe('RequisicionesPage', () => {
  it('no muestra el vacío cuando la carga falla', async () => {
    api.requisiciones.listar.mockRejectedValueOnce(new Error('No se pudo conectar'));
    renderEn(<RequisicionesPage />, { ruta: '/requisiciones' });
    expect(await screen.findByRole('alert')).toHaveTextContent('No se pudo conectar');
    expect(screen.queryByText('Aún no hay requisiciones.')).not.toBeInTheDocument();
  });
});
