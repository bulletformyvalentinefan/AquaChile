import { act, renderHook, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useCarga } from './useCarga';

describe('useCarga', () => {
  afterEach(() => {
    Object.defineProperty(document, 'visibilityState', { value: 'visible', configurable: true });
  });

  it('carga los datos y permite reemplazarlos', async () => {
    const cargar = vi.fn().mockResolvedValue('ok');
    const { result } = renderHook(() => useCarga(cargar, []));

    await waitFor(() => expect(result.current.cargando).toBe(false));
    expect(result.current.datos).toBe('ok');

    act(() => result.current.setDatos('nuevo'));
    expect(result.current.datos).toBe('nuevo');
  });

  it('expone el error si la carga falla', async () => {
    const cargar = vi.fn().mockRejectedValue(new Error('falló'));
    const { result } = renderHook(() => useCarga(cargar, []));

    await waitFor(() => expect(result.current.cargando).toBe(false));
    expect(result.current.error).toBe('falló');
    expect(result.current.datos).toBeNull();
  });

  it('no recarga si la pestaña está oculta', async () => {
    const cargar = vi.fn().mockResolvedValue('ok');
    const { result } = renderHook(() => useCarga(cargar, []));
    await waitFor(() => expect(result.current.cargando).toBe(false));

    const llamadas = cargar.mock.calls.length;
    Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true });
    act(() => {
      window.dispatchEvent(new Event('focus'));
    });

    expect(cargar.mock.calls.length).toBe(llamadas);
  });
});
