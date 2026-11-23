// Carga datos asíncronos con estados de carga y error.
import { useCallback, useEffect, useRef, useState } from 'react';
import { mensajeError } from '../api/cliente';

export function useCarga<T>(cargar: () => Promise<T>, deps: unknown[]) {
  const [datos, setDatos] = useState<T | null>(null);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const secuencia = useRef(0);

  // `deps` decide cuándo volver a cargar (igual que en useEffect).
  const fn = useCallback(cargar, deps);

  const recargar = useCallback(async () => {
    const peticion = ++secuencia.current;
    setCargando(true);
    setError(null);
    try {
      const resultado = await fn();
      if (peticion === secuencia.current) setDatos(resultado);
    } catch (e) {
      if (peticion === secuencia.current) setError(mensajeError(e));
    } finally {
      if (peticion === secuencia.current) setCargando(false);
    }
  }, [fn]);

  useEffect(() => {
    // Al cambiar de filtro o ruta no se muestran datos de la consulta anterior.
    setDatos(null);
    void recargar();
    return () => { secuencia.current += 1; };
  }, [recargar]);

  return { datos, setDatos, cargando, error, recargar };
}
