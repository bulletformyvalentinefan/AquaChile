// Sesión del usuario (RF01). El login es simulado con usuarios ficticios.
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { apiAuth } from '../api/auth';
import { borrarSesion, guardarSesion, leerSesion } from '../lib/sesion';
import type { Rol, Usuario } from '../lib/types';

interface Sesion {
  usuario: Usuario | null;
  iniciarSesion: (correo: string) => Promise<void>;
  cerrarSesion: () => void;
}

const Ctx = createContext<Sesion | null>(null);

export function SesionProvider({ children, usuario: usuarioInicial }: { children: ReactNode; usuario?: Usuario }) {
  const [usuario, setUsuario] = useState<Usuario | null>(() => usuarioInicial ?? leerSesion());
  const navigate = useNavigate();
  const location = useLocation();

  // Sin sesión, cualquier ruta interna vuelve al login.
  useEffect(() => {
    if (usuarioInicial) return;
    if (!usuario && location.pathname !== '/login') navigate('/login', { replace: true });
  }, [usuario, usuarioInicial, location.pathname, navigate]);

  async function iniciarSesion(correo: string) {
    const autenticado = await apiAuth.login(correo);
    setUsuario(autenticado);
    guardarSesion(autenticado);
    navigate('/', { replace: true });
  }

  function cerrarSesion() {
    setUsuario(null);
    borrarSesion();
    navigate('/login', { replace: true });
  }

  return <Ctx.Provider value={{ usuario, iniciarSesion, cerrarSesion }}>{children}</Ctx.Provider>;
}

export function useSesion(): Sesion {
  const s = useContext(Ctx);
  if (!s) throw new Error('useSesion debe usarse dentro de <SesionProvider>');
  return s;
}

// Permisos por rol según el caso (sección 4.3). La UI oculta lo que el rol no puede hacer;
// el backend también lo valida.
export function puede(rol: Rol, accion: 'crearSolicitud' | 'cambiarEstado' | 'editarSolicitud' | 'crearCandidato' | 'editarCandidato' | 'editarEvaluacion'): boolean {
  switch (accion) {
    case 'crearSolicitud':
    case 'editarSolicitud':
    case 'crearCandidato':
    case 'editarCandidato':
      return rol === 'admin' || rol === 'analista';
    case 'cambiarEstado':
    case 'editarEvaluacion':
      return rol === 'admin' || rol === 'evaluador';
  }
}
