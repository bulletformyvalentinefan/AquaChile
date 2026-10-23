import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Perfil } from './api-client';

interface AuthState {
  perfil: Perfil | null;
  loading: boolean;
  error: string | null;
  demo: boolean;
  revision: number;
  retry: () => void;
  login: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
}
const AuthContext = createContext<AuthState | null>(null);
export function useAuth() {
  const value = useContext(AuthContext);
  if (!value) throw new Error('useAuth fuera de AuthProvider');
  return value;
}

export function AuthProvider({ children, client, fetchPerfil, demo = false, configurationError = null }: {
  children: ReactNode;
  client: SupabaseClient | null;
  fetchPerfil: (signal?: AbortSignal) => Promise<Perfil>;
  demo?: boolean;
  configurationError?: string | null;
}) {
  const [perfil, setPerfil] = useState<Perfil | null>(null);
  const [loading, setLoading] = useState(!demo);
  const [error, setError] = useState<string | null>(null);
  const [revision, setRevision] = useState(0);
  const generation = useRef(0);
  const perfilRequest = useRef<AbortController | null>(null);
  useEffect(() => {
    if (demo) return;
    setPerfil(null);
    setError(null);
    setLoading(true);
    if (configurationError || !client) {
      setError(configurationError || 'Configura Supabase Auth para iniciar sesion.');
      setLoading(false);
      return;
    }
    let active = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const update = (session: unknown) => {
      if (!active) return;
      const current = ++generation.current;
      clearTimeout(timer);
      perfilRequest.current?.abort();
      setPerfil(null);
      setError(null);
      setLoading(!!session);
      if (!session) return;
      // Supabase debe liberar su lock antes de que la API pida el token.
      timer = setTimeout(async () => {
        if (!active || current !== generation.current) return;
        const controller = new AbortController();
        perfilRequest.current = controller;
        try {
          const result = await fetchPerfil(controller.signal);
          if (active && current === generation.current) setPerfil(result);
        } catch {
          if (active && current === generation.current) setError('No se pudo cargar el perfil. Reintenta o cierra la sesion.');
        } finally {
          if (active && current === generation.current) setLoading(false);
        }
      }, 0);
    };
    const { data: { subscription } } = client.auth.onAuthStateChange((_event, session) => {
      update(session);
    });
    const initial = generation.current;
    void client.auth.getSession().then(({ data, error: sessionError }) => {
      if (!active || initial !== generation.current) return;
      if (sessionError) {
        setError('No se pudo recuperar la sesion.');
        setLoading(false);
      } else update(data.session);
    }).catch(() => {
      if (active && initial === generation.current) { setError('No se pudo recuperar la sesion.'); setLoading(false); }
    });
    return () => { active = false; clearTimeout(timer); perfilRequest.current?.abort(); subscription.unsubscribe(); };
  }, [client, fetchPerfil, demo, configurationError, revision]);

  async function login(email: string, password: string) {
    if (!client || configurationError) return;
    setError(null);
    try {
      const { error } = await client.auth.signInWithPassword({ email, password });
      if (error) setError('No se pudo iniciar sesion. Revisa tus credenciales.');
    } catch { setError('No se pudo iniciar sesion.'); }
  }
  async function logout() {
    generation.current++;
    perfilRequest.current?.abort();
    setPerfil(null);
    setLoading(true);
    if (client) {
      try {
        const { error } = await client.auth.signOut();
        if (error) { setError('No se pudo cerrar la sesion. Reintenta.'); setLoading(false); return; }
      } catch { setError('No se pudo cerrar la sesion. Reintenta.'); setLoading(false); return; }
    }
    setRevision((n) => n + 1);
  }
  function retry() {
    generation.current++;
    perfilRequest.current?.abort();
    setPerfil(null);
    setError(null);
    setLoading(true);
    setRevision((n) => n + 1);
  }
  return <AuthContext.Provider value={{ perfil, loading, error, demo, revision, login, logout, retry }}>{children}</AuthContext.Provider>;
}
