// Carga datos asíncronos con estados de carga y error.
import { useCallback, useEffect, useState } from 'react';
import { mensajeError } from '../api/cliente';

export function useCarga<T>(cargar: () => Promise<T>, deps: unknown[]) {
  const [datos, setDatos] = useState<T | null>(null);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // `deps` decide cuándo volver a cargar (igual que en useEffect).
  const fn = useCallback(cargar, deps);

  const recargar = useCallback(async () => {
    setCargando(true);
    setError(null);
    try {
      setDatos(await fn());
    } catch (e) {
      setError(mensajeError(e));
    } finally {
      setCargando(false);
    }
  }, [fn]);

  useEffect(() => {
    void recargar();
  }, [recargar]);

  return { datos, setDatos, cargando, error, recargar };
}
