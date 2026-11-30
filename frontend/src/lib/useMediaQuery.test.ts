import { act, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useMediaQuery } from './useMediaQuery';

afterEach(() => vi.unstubAllGlobals());

describe('useMediaQuery', () => {
  it('devuelve false cuando el navegador no soporta matchMedia', () => {
    vi.stubGlobal('matchMedia', undefined);
    expect(renderHook(() => useMediaQuery('(max-width: 700px)')).result.current).toBe(false);
  });

  it('sigue los cambios de la media query', () => {
    let listener: (() => void) | null = null;
    const media = {
      matches: false,
      addEventListener: (_: string, fn: () => void) => { listener = fn; },
      removeEventListener: vi.fn(),
    };
    vi.stubGlobal('matchMedia', () => media);
    const { result, unmount } = renderHook(() => useMediaQuery('(max-width: 700px)'));
    expect(result.current).toBe(false);
    media.matches = true;
    act(() => listener?.());
    expect(result.current).toBe(true);
    unmount();
    expect(media.removeEventListener).toHaveBeenCalled();
  });
});
