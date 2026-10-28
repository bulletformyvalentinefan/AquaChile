// Estado global de solicitudes: carga desde el repositorio y expone acciones a las páginas.
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { crearRepositorio, type Repositorio, type ResultadoCarpeta } from './repositorio';
import type { ArchivosSolicitud, Documento, Solicitud, SolicitudCambios, SolicitudInput } from './types';

interface Valor {
  solicitudes: Solicitud[];
  cargando: boolean;
  error: string | null;
  modo: Repositorio['modo'];
  recargar: () => Promise<void>;
  // Guarda la solicitud y arma su carpeta. Si la carpeta queda incompleta la
  // solicitud igual se guarda y se informan los errores para reintentar.
  crear: (input: SolicitudInput) => Promise<{ solicitud: Solicitud; erroresCarpeta: string[] }>;
  actualizar: (id: string, cambios: SolicitudCambios) => Promise<void>;
  listarDocumentos: (solicitudId: string) => Promise<Documento[]>;
  prepararCarpeta: (s: Solicitud, archivos: ArchivosSolicitud) => Promise<ResultadoCarpeta>;
  urlDescarga: (doc: Documento) => Promise<string | null>;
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

  const prepararCarpeta = useCallback(
    async (s: Solicitud, archivos: ArchivosSolicitud) => {
      const r = await repo.prepararCarpeta(s, archivos);
      setSolicitudes((prev) => prev.map((x) => (x.id === s.id ? { ...x, carpeta: r.carpeta } : x)));
      return r;
    },
    [repo],
  );

  const crear = useCallback(
    async (input: SolicitudInput) => {
      const nueva = await repo.crear(input);
      setSolicitudes((prev) => [nueva, ...prev]);
      try {
        const r = await prepararCarpeta(nueva, { cv: input.cv, descriptor: input.descriptor });
        return { solicitud: { ...nueva, carpeta: r.carpeta }, erroresCarpeta: r.errores };
      } catch (e) {
        return { solicitud: nueva, erroresCarpeta: [e instanceof Error ? e.message : 'No se pudo crear la carpeta'] };
      }
    },
    [repo, prepararCarpeta],
  );

  const actualizar = useCallback(
    async (id: string, cambios: SolicitudCambios) => {
      const act = await repo.actualizar(id, cambios);
      setSolicitudes((prev) => prev.map((s) => (s.id === id ? act : s)));
    },
    [repo],
  );

  const valor = useMemo(
    () => ({
      solicitudes,
      cargando,
      error,
      modo: repo.modo,
      recargar,
      crear,
      actualizar,
      listarDocumentos: repo.listarDocumentos,
      prepararCarpeta,
      urlDescarga: repo.urlDescarga,
    }),
    [solicitudes, cargando, error, repo, recargar, crear, actualizar, prepararCarpeta],
  );

  return <Ctx.Provider value={valor}>{children}</Ctx.Provider>;
}

export function useSolicitudes(): Valor {
  const v = useContext(Ctx);
  if (!v) throw new Error('useSolicitudes debe usarse dentro de <SolicitudesProvider>');
  return v;
}
