import { useEffect, useState } from 'react';

// Devuelve true cuando el viewport cumple la media query. En jsdom no hay
// matchMedia, así que el valor por defecto es false (vista de escritorio).
export function useMediaQuery(query: string): boolean {
  const leer = () =>
    typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      ? window.matchMedia(query).matches
      : false;
  const [coincide, setCoincide] = useState(leer);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const media = window.matchMedia(query);
    const cambiar = () => setCoincide(media.matches);
    cambiar();
    media.addEventListener?.('change', cambiar);
    return () => media.removeEventListener?.('change', cambiar);
  }, [query]);

  return coincide;
}
