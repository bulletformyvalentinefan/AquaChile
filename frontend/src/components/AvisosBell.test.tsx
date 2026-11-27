import { screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { renderEn } from '../test/utils';
import { AvisosBell } from './AvisosBell';

const api = vi.hoisted(() => ({
  resumen: vi.fn(),
  listar: vi.fn(),
  marcarLeida: vi.fn(),
  leerTodas: vi.fn(),
}));
vi.mock('../api/avisos', () => ({ apiAvisos: api }));

beforeEach(() => {
  vi.clearAllMocks();
  api.resumen.mockResolvedValue({ noLeidos: 2, total: 3 });
  api.listar.mockResolvedValue([]);
});

describe('AvisosBell', () => {
  it('muestra los avisos sin leer en el badge', async () => {
    renderEn(<AvisosBell />);
    expect(await screen.findByLabelText('Avisos, 2 sin leer')).toBeInTheDocument();
    expect(screen.getByText('2')).toBeInTheDocument();
    await waitFor(() => expect(api.resumen).toHaveBeenCalled());
  });
});
