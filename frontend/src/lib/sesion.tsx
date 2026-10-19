// Sesión de la aplicación (DEV-01).
//
// Modo API: la identidad es Supabase Auth y el perfil (rol y permisos) lo
// resuelve el servidor con GET /api/me. El navegador nunca elige su rol.
// Modo demo: se elige un rol ficticio de forma explícita; nada se persiste.

import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { ApiDatos } from './api-client';
import { usuarioDemo } from './permisos';
import type { Rol, Usuario } from './types';
import { mensajeDeSesion, SesionCtx, type EstadoSesion, type SesionValue } from './useSesion';

/** Proveedor de identidad. Supabase Auth en producción; dobles en tests. */
export interface AdaptadorAuth {
  haySesion(): Promise<boolean>;
  ingresar(email: string, password: string): Promise<void>;
  salir(): Promise<void>;
  /** Avisa cuando la sesión termina fuera de la app (expiró, otra pestaña). */
  alTerminar(callback: () => void): () => void;
}

interface Props {
  api: ApiDatos;
  auth: AdaptadorAuth | null;
  /** En modo demo la capa de datos necesita saber qué usuario ficticio actúa. */
  alCambiarUsuarioDemo?: (usuario: Usuario | null) => void;
  children: ReactNode;
}

export function SesionProvider({ api, auth, alCambiarUsuarioDemo, children }: Props) {
  const modo = api.modo;
  const [estado, setEstado] = useState<EstadoSesion>(modo === 'demo' ? 'anonimo' : 'cargando');
  const [usuario, setUsuario] = useState<Usuario | null>(null);
  const [mensaje, setMensaje] = useState('');
  const [intento, setIntento] = useState(0);

  const cerrarLocal = useCallback((texto: string) => {
    setUsuario(null);
    setEstado('anonimo');
    setMensaje(texto);
  }, []);

  const resolverPerfil = useCallback(async () => {
    try {
      const perfil = await api.me();
      setUsuario(perfil);
      setEstado('autenticado');
      setMensaje('');
    } catch (error) {
      const resultado = mensajeDeSesion(error);
      if (resultado.cerrar && auth) await auth.salir().catch(() => undefined);
      setUsuario(null);
      setEstado(resultado.estado);
      setMensaje(resultado.mensaje);
    }
  }, [api, auth]);

  // Al montar (y al reintentar) se comprueba si hay sesión y se pide el perfil.
  useEffect(() => {
    if (modo === 'demo') return;
    let vigente = true;
    (async () => {
      if (!auth) {
        setEstado('error');
        setMensaje('La autenticación no está configurada (VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY).');
        return;
      }
      setEstado('cargando');
      const hay = await auth.haySesion().catch(() => false);
      if (!vigente) return;
      if (!hay) {
        setEstado('anonimo');
        return;
      }
      await resolverPerfil();
    })();
    return () => {
      vigente = false;
    };
  }, [modo, auth, resolverPerfil, intento]);

  // Si la sesión termina fuera de la app, se pierde el acceso de inmediato.
  useEffect(() => {
    if (modo === 'demo' || !auth) return;
    return auth.alTerminar(() => cerrarLocal('Tu sesión terminó. Vuelve a ingresar.'));
  }, [modo, auth, cerrarLocal]);

  const ingresar = useCallback(
    async (email: string, password: string) => {
      if (!auth) throw new Error('La autenticación no está configurada.');
      await auth.ingresar(email, password);
      setEstado('cargando');
      await resolverPerfil();
    },
    [auth, resolverPerfil],
  );

  const ingresarDemo = useCallback(
    (rol: Rol) => {
      if (modo !== 'demo') return;
      const demo = usuarioDemo(rol);
      alCambiarUsuarioDemo?.(demo);
      setUsuario(demo);
      setEstado('autenticado');
      setMensaje('');
    },
    [modo, alCambiarUsuarioDemo],
  );

  const salir = useCallback(async () => {
    if (modo === 'demo') {
      alCambiarUsuarioDemo?.(null);
    } else if (auth) {
      await auth.salir();
    }
    cerrarLocal('');
  }, [modo, auth, alCambiarUsuarioDemo, cerrarLocal]);

  const reintentar = useCallback(() => setIntento((n) => n + 1), []);

  const valor = useMemo<SesionValue>(
    () => ({ estado, usuario, mensaje, modo, api, ingresar, ingresarDemo, salir, reintentar }),
    [estado, usuario, mensaje, modo, api, ingresar, ingresarDemo, salir, reintentar],
  );

  return <SesionCtx.Provider value={valor}>{children}</SesionCtx.Provider>;
}
