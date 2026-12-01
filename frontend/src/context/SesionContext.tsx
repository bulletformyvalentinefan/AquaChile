// Sesión del usuario (RF01). Acceso interno.
import { createContext, useContext, useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { apiAuth } from '../api/auth';
import { borrarConexionGoogle } from '../api/googleCalendar';
import { borrarSesion, guardarSesion, leerSesion } from '../lib/sesion';
import type { Rol, Usuario } from '../lib/types';

interface Sesion {
  usuario: Usuario | null;
  iniciarSesion: (correo: string, destino?: string) => Promise<void>;
  cerrarSesion: () => void;
}

const Ctx = createContext<Sesion | null>(null);

export function SesionProvider({ children, usuario: usuarioInicial }: { children: ReactNode; usuario?: Usuario }) {
  const [usuario, setUsuario] = useState<Usuario | null>(() => usuarioInicial ?? leerSesion());
  const navigate = useNavigate();

  async function iniciarSesion(correo: string, destino = '/panel') {
    const autenticado = await apiAuth.login(correo);
    setUsuario(autenticado);
    guardarSesion(autenticado);
    navigate(destino, { replace: true });
  }

  function cerrarSesion() {
    if (usuario) borrarConexionGoogle(usuario.id);
    try {
      sessionStorage.clear();
    } catch {
      // Almacenamiento bloqueado: no hay nada que limpiar.
    }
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

export type Accion =
  | 'verPanel'
  | 'verCandidatos'
  | 'verSolicitudes'
  | 'verPlanner'
  | 'verEstadisticas'
  | 'verArchivos'
  | 'verAsistente'
  | 'verAjustes'
  | 'crearSolicitud'
  | 'cambiarEstado'
  | 'editarSolicitud'
  | 'crearCandidato'
  | 'editarCandidato'
  | 'editarEvaluacion'
  | 'revisarPostulaciones'
  | 'agendarEntrevista'
  | 'verM365'
  | 'configurarM365'
  | 'gestionarRequisiciones'
  | 'accionRequisicion'
  | 'editarPerfiles';

// Permisos por rol según el caso (sección 4.3). La UI oculta lo que el rol no puede hacer;
// el backend también lo valida.
export function puede(rol: Rol, accion: Accion): boolean {
  switch (accion) {
    case 'verPanel':
      return true;
    case 'verCandidatos':
      return rol === 'admin' || rol === 'analista';
    case 'verSolicitudes':
      return rol === 'admin' || rol === 'analista' || rol === 'evaluador' || rol === 'jefatura';
    case 'verPlanner':
      return rol === 'admin' || rol === 'analista' || rol === 'evaluador';
    case 'verEstadisticas':
      return rol === 'admin' || rol === 'analista' || rol === 'jefatura';
    case 'verArchivos':
      return rol === 'admin' || rol === 'analista';
    case 'verAsistente':
      return true;
    case 'verAjustes':
      return true;
    case 'crearSolicitud':
    case 'editarSolicitud':
    case 'crearCandidato':
    case 'editarCandidato':
    case 'revisarPostulaciones':
      return rol === 'admin' || rol === 'analista';
    case 'editarPerfiles':
      return rol === 'admin' || rol === 'jefatura';
    case 'agendarEntrevista':
      return rol === 'admin' || rol === 'analista';
    case 'gestionarRequisiciones':
      return rol === 'admin' || rol === 'analista' || rol === 'jefatura';
    case 'accionRequisicion':
      return rol === 'admin' || rol === 'analista';
    case 'cambiarEstado':
    case 'editarEvaluacion':
      return rol === 'admin' || rol === 'evaluador';
    case 'verM365':
      return rol === 'admin' || rol === 'analista';
    case 'configurarM365':
      return rol === 'admin';
  }
}
