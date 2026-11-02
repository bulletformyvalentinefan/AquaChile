import { act, renderHook } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { useCarga } from './useCarga';

function diferida() {
  let resolve!: (valor: string) => void;
  let reject!: (error: Error) => void;
  const promise = new Promise<string>((si, no) => { resolve = si; reject = no; });
  return { promise, resolve, reject };
}

it.each([false, true])('ignora una respuesta anterior, incluso si falla: %s', async (falla) => {
  const antigua = diferida();
  const reciente = diferida();
  const cargar = vi.fn().mockReturnValueOnce(antigua.promise).mockReturnValueOnce(reciente.promise);
  const { result, rerender } = renderHook(({ q }) => useCarga(() => cargar(), [q]), { initialProps: { q: 'o' } });
  rerender({ q: 'operador' });
  await act(async () => { reciente.resolve('operador'); });
  await act(async () => { if (falla) antigua.reject(new Error('antigua')); else antigua.resolve('o'); });
  expect(result.current.datos).toBe('operador');
  expect(result.current.error).toBeNull();
  expect(result.current.cargando).toBe(false);
});

it('una respuesta obsoleta no termina la carga vigente', async () => {
  const antigua = diferida();
  const reciente = diferida();
  const cargar = vi.fn().mockReturnValueOnce(antigua.promise).mockReturnValueOnce(reciente.promise);
  const { result } = renderHook(() => useCarga(cargar, []));
  let recarga!: Promise<void>;
  act(() => { recarga = result.current.recargar(); });
  await act(async () => { antigua.resolve('antigua'); });
  expect(result.current.cargando).toBe(true);
  expect(result.current.datos).toBeNull();
  await act(async () => { reciente.resolve('reciente'); await recarga; });
  expect(result.current.datos).toBe('reciente');
});

it('invalida la petición al desmontar', async () => {
  const pendiente = diferida();
  const { result, unmount } = renderHook(() => useCarga(() => pendiente.promise, []));
  unmount();
  await act(async () => { pendiente.resolve('tarde'); });
  expect(result.current.datos).toBeNull();
});
