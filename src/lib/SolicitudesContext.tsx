// Estado global de solicitudes: carga desde el repositorio y expone acciones a las páginas.
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { crearRepositorio, type Repositorio } from './repositorio';
import type { Solicitud, SolicitudCambios, SolicitudInput } from './types';

interface Valor {
  solicitudes: Solicitud[];
  cargando: boolean;
  error: string | null;
  modo: Repositorio['modo'];
  recargar: () => Promise<void>;
  crear: (input: SolicitudInput) => Promise<Solicitud>;
  actualizar: (id: string, cambios: SolicitudCambios) => Promise<void>;
}

const Ctx = createContext<Valor | null>(null);

export function SolicitudesProvider({ children, repositorio }: { children: ReactNode; repositorio?: Repositorio }) {
  const [repo] = useState(() => repositorio ?? crearRepositorio());
  const [solicitudes, setSolicitudes] = useState<Solicitud[]>([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const recargar = useCallback(async () => {
    setCargando(true);
    setError(null);
    try {
      setSolicitudes(await repo.listar());
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudieron cargar las solicitudes');
    } finally {
      setCargando(false);
    }
  }, [repo]);

  useEffect(() => {
    void recargar();
  }, [recargar]);

  const crear = useCallback(
    async (input: SolicitudInput) => {
      const nueva = await repo.crear(input);
      setSolicitudes((prev) => [nueva, ...prev]);
      return nueva;
    },
    [repo],
  );

  const actualizar = useCallback(
    async (id: string, cambios: SolicitudCambios) => {
      const act = await repo.actualizar(id, cambios);
      setSolicitudes((prev) => prev.map((s) => (s.id === id ? act : s)));
    },
    [repo],
  );

  const valor = useMemo(
    () => ({ solicitudes, cargando, error, modo: repo.modo, recargar, crear, actualizar }),
    [solicitudes, cargando, error, repo.modo, recargar, crear, actualizar],
  );

  return <Ctx.Provider value={valor}>{children}</Ctx.Provider>;
}

export function useSolicitudes(): Valor {
  const v = useContext(Ctx);
  if (!v) throw new Error('useSolicitudes debe usarse dentro de <SolicitudesProvider>');
  return v;
}
