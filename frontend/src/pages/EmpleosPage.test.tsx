import { act, fireEvent, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { renderEn } from '../test/utils';
import { EmpleosPage } from './EmpleosPage';

const api = vi.hoisted(() => ({ listar: vi.fn() }));
vi.mock('../api/s1', () => ({ apiEmpleos: api }));

beforeEach(() => {
  vi.clearAllMocks();
  api.listar.mockResolvedValue([]);
});

afterEach(() => vi.useRealTimers());

describe('EmpleosPage', () => {
  it('espera a que se deje de escribir antes de buscar', async () => {
    vi.useFakeTimers();
    renderEn(<EmpleosPage />, { ruta: '/empleos' });
    expect(api.listar).toHaveBeenCalledTimes(1);

    fireEvent.change(screen.getByLabelText('Buscar vacante'), { target: { value: 'op' } });
    await act(async () => { vi.advanceTimersByTime(299); });
    expect(api.listar).toHaveBeenCalledTimes(1);

    await act(async () => { vi.advanceTimersByTime(1); });
    expect(api.listar).toHaveBeenLastCalledWith({ q: 'op' });
  });

  it('no muestra el vacío cuando la carga falla', async () => {
    api.listar.mockRejectedValueOnce(new Error('No se pudo conectar'));
    renderEn(<EmpleosPage />, { ruta: '/empleos' });
    expect(await screen.findByRole('alert')).toHaveTextContent('No se pudo conectar');
    expect(screen.queryByText('No hay vacantes publicadas.')).not.toBeInTheDocument();
  });
});
