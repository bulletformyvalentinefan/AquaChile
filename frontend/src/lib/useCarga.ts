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

  // Una acción local ya trae el estado nuevo: invalida la carga en vuelo para
  // que una respuesta vieja no la pise.
  const actualizarDatos = useCallback((valor: T | null | ((previo: T | null) => T | null)) => {
    secuencia.current += 1;
    setCargando(false);
    setError(null);
    setDatos(valor);
  }, []);

  useEffect(() => {
    // Al cambiar de filtro o ruta no se muestran datos de la consulta anterior.
    setDatos(null);
    void recargar();
    return () => { secuencia.current += 1; };
  }, [recargar]);

  // Otra persona pudo cambiar el estado: al volver a la ventana se resincroniza.
  useEffect(() => {
    let ultima = 0;
    const alVolver = () => {
      if (document.visibilityState === 'hidden') return;
      // `focus` y `visibilitychange` suelen dispararse juntos: se evita duplicar.
      const ahora = Date.now();
      if (ahora - ultima < 1000) return;
      ultima = ahora;
      void recargar();
    };
    window.addEventListener('focus', alVolver);
    document.addEventListener('visibilitychange', alVolver);
    return () => {
      window.removeEventListener('focus', alVolver);
      document.removeEventListener('visibilitychange', alVolver);
    };
  }, [recargar]);

  return { datos, setDatos: actualizarDatos, cargando, error, recargar };
}
