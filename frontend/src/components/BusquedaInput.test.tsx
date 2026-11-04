import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { BusquedaInput } from './BusquedaInput';

afterEach(() => vi.useRealTimers());

it('agrupa pulsaciones y utiliza el callback vigente a los 300 ms', () => {
  vi.useFakeTimers();
  const buscar = vi.fn();
  const actualizado = vi.fn();
  const { rerender } = render(<BusquedaInput aria-label="Buscar" value="" onBuscar={buscar} />);
  for (const value of ['o', 'op', 'operador']) fireEvent.change(screen.getByLabelText('Buscar'), { target: { value } });
  act(() => vi.advanceTimersByTime(299));
  expect(buscar).not.toHaveBeenCalled();
  rerender(<BusquedaInput aria-label="Buscar" value="" onBuscar={actualizado} />);
  act(() => vi.advanceTimersByTime(1));
  expect(actualizado).toHaveBeenCalledExactlyOnceWith('operador');
});

it('sincroniza navegación externa y cancela búsquedas al desmontar', () => {
  vi.useFakeTimers();
  const buscar = vi.fn();
  const { rerender, unmount } = render(<BusquedaInput aria-label="Buscar" value="uno" onBuscar={buscar} />);
  fireEvent.change(screen.getByLabelText('Buscar'), { target: { value: 'pendiente' } });
  rerender(<BusquedaInput aria-label="Buscar" value="dos" onBuscar={buscar} />);
  expect(screen.getByLabelText('Buscar')).toHaveValue('dos');
  act(() => vi.advanceTimersByTime(300));
  expect(buscar).not.toHaveBeenCalled();
  fireEvent.change(screen.getByLabelText('Buscar'), { target: { value: 'pendiente' } });
  unmount();
  act(() => vi.advanceTimersByTime(300));
  expect(buscar).not.toHaveBeenCalled();
});
