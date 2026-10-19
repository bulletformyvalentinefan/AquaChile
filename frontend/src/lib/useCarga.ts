// Lectura asíncrona con estados de carga, error y reintento (REQ-FE-02).
// "cargando" se deriva de la clave: mientras la respuesta no corresponda a la
// clave vigente, no se muestran datos viejos como si fueran actuales.
import { useCallback, useEffect, useState } from 'react';
import { textoError } from './acciones';

interface Resultado<T> {
  clave: string;
  datos?: T;
  error?: string;
}

export function useCarga<T>(clave: string | null, cargar: () => Promise<T>) {
  const [resultado, setResultado] = useState<Resultado<T>>({ clave: '' });
  const [intento, setIntento] = useState(0);
  const claveEfectiva = clave === null ? null : `${clave}#${intento}`;

  useEffect(() => {
    if (claveEfectiva === null) return;
    let vigente = true;
    cargar()
      .then((datos) => vigente && setResultado({ clave: claveEfectiva, datos }))
      .catch((error) => vigente && setResultado({ clave: claveEfectiva, error: textoError(error) }));
    return () => {
      vigente = false;
    };
    // La clave resume las dependencias de la carga.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [claveEfectiva]);

  const recargar = useCallback(() => setIntento((n) => n + 1), []);
  const vigente = claveEfectiva !== null && resultado.clave === claveEfectiva;
  return {
    datos: vigente ? resultado.datos : undefined,
    error: vigente ? resultado.error ?? '' : '',
    cargando: claveEfectiva !== null && !vigente,
    recargar,
  };
}
