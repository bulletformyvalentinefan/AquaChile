import { act, renderHook, waitFor } from '@testing-library/react';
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

it('descarta los datos de la consulta anterior al cambiar las dependencias', async () => {
  const primera = diferida();
  const segunda = diferida();
  const cargar = vi.fn().mockReturnValueOnce(primera.promise).mockReturnValueOnce(segunda.promise);
  const { result, rerender } = renderHook(({ q }) => useCarga(() => cargar(), [q]), { initialProps: { q: 'uno' } });
  await act(async () => { primera.resolve('uno'); });
  expect(result.current.datos).toBe('uno');
  rerender({ q: 'dos' });
  expect(result.current.datos).toBeNull();
  await act(async () => { segunda.resolve('dos'); });
  expect(result.current.datos).toBe('dos');
});

it('mantiene los datos visibles mientras se recarga manualmente', async () => {
  const cargar = vi.fn().mockResolvedValueOnce('datos');
  const { result } = renderHook(() => useCarga(cargar, []));
  await waitFor(() => expect(result.current.datos).toBe('datos'));
  let recarga!: Promise<void>;
  act(() => { recarga = result.current.recargar(); });
  expect(result.current.datos).toBe('datos');
  await act(async () => { await recarga; });
});

it('una actualización local invalida una recarga pendiente', async () => {
  const pendiente = diferida();
  const cargar = vi.fn().mockReturnValueOnce(pendiente.promise);
  const { result } = renderHook(() => useCarga(cargar, []));

  act(() => { result.current.setDatos('manual'); });
  await act(async () => { pendiente.resolve('vieja'); });

  expect(result.current.datos).toBe('manual');
  expect(result.current.cargando).toBe(false);
});

it('recarga al volver a la ventana', async () => {
  const cargar = vi.fn().mockResolvedValueOnce('inicial').mockResolvedValueOnce('actualizado');
  const { result } = renderHook(() => useCarga(cargar, []));
  await waitFor(() => expect(result.current.datos).toBe('inicial'));

  act(() => { window.dispatchEvent(new Event('focus')); });
  await waitFor(() => expect(result.current.datos).toBe('actualizado'));
});
