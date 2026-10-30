// Sesión del usuario (RF01). Mientras no exista login se usa un administrador de demo.
import { createContext, useContext, useState, type ReactNode } from 'react';
import type { Rol, Usuario } from '../lib/types';

interface Sesion {
  usuario: Usuario;
  // TODO: iniciarSesion(correo) y cerrarSesion(), contra POST /api/auth/login.
}

const USUARIO_DEMO: Usuario = { id: '00000000-0000-4000-8000-000000000001', nombre: 'Admin Demo', correo: 'admin@demo.cl', rol: 'admin' };

const Ctx = createContext<Sesion | null>(null);

export function SesionProvider({ children, usuario = USUARIO_DEMO }: { children: ReactNode; usuario?: Usuario }) {
  const [actual] = useState(usuario);
  return <Ctx.Provider value={{ usuario: actual }}>{children}</Ctx.Provider>;
}

export function useSesion(): Sesion {
  const s = useContext(Ctx);
  if (!s) throw new Error('useSesion debe usarse dentro de <SesionProvider>');
  return s;
}

// Permisos por rol según el caso (sección 4.3). La UI oculta lo que el rol no puede hacer;
// el backend también lo valida.
export function puede(rol: Rol, accion: 'crearSolicitud' | 'cambiarEstado' | 'editarSolicitud' | 'crearCandidato' | 'editarCandidato'): boolean {
  switch (accion) {
    case 'crearSolicitud':
    case 'editarSolicitud':
    case 'crearCandidato':
    case 'editarCandidato':
      return rol === 'admin' || rol === 'analista';
    case 'cambiarEstado':
      return rol === 'admin' || rol === 'evaluador';
  }
}
