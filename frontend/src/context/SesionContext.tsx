// Sesión del usuario (RF01). Acceso interno.
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { apiAuth } from '../api/auth';
import { registrarExpiracionSesion } from '../api/cliente';
import { borrarSesion, guardarSesion, leerSesion } from '../lib/sesion';
import type { Rol, Usuario } from '../lib/types';

interface Sesion {
  usuario: Usuario | null;
  iniciarSesion: (correo: string, password: string, destino?: string) => Promise<void>;
  cerrarSesion: () => void;
}

const Ctx = createContext<Sesion | null>(null);

export function SesionProvider({ children, usuario: usuarioInicial }: { children: ReactNode; usuario?: Usuario }) {
  const [usuario, setUsuario] = useState<Usuario | null>(() => usuarioInicial ?? leerSesion());
  const navigate = useNavigate();

  // Un 401 de una ruta autenticada cierra la sesión local y vuelve al login.
  useEffect(() => {
    registrarExpiracionSesion(() => {
      setUsuario(null);
      borrarSesion();
      navigate('/login', { replace: true });
    });
    return () => registrarExpiracionSesion(null);
  }, [navigate]);

  async function iniciarSesion(correo: string, password: string, destino = '/panel') {
    const { usuario: autenticado, token } = await apiAuth.login(correo, password);
    setUsuario(autenticado);
    guardarSesion(autenticado, token);
    navigate(destinoSeguro(autenticado, destino), { replace: true });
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
  | 'eliminarPostulante'
  | 'eliminarCandidato'
  | 'agendarEntrevista'
  | 'verM365'
  | 'verAuditoria'
  | 'moverPlanner'
  | 'configurarM365'
  | 'gestionarRequisiciones'
  | 'accionRequisicion'
  | 'editarPerfiles';

// Un enlace guardado antes del login puede apuntar a una solicitud de otro rol
// o a una ruta que ese rol no puede abrir. En ese caso se vuelve al panel.
export function destinoSeguro(usuario: Usuario, destino?: string): string {
  if (!destino || !destino.startsWith('/')) return '/panel';
  // El evaluador puede abrir una solicitud asignada desde la lista, pero un
  // deep link viejo no se valida en el cliente: se evita el 404 de entrada.
  if (usuario.rol === 'evaluador' && /^\/solicitudes\/[^/]+/.test(destino)) return '/solicitudes';
  const rutas: [RegExp, Accion][] = [
    [/^\/solicitudes\/nueva/, 'crearSolicitud'],
    [/^\/solicitudes/, 'verSolicitudes'],
    [/^\/candidatos\/nuevo/, 'crearCandidato'],
    [/^\/candidatos/, 'verCandidatos'],
    [/^\/requisiciones/, 'gestionarRequisiciones'],
    [/^\/administracion\/perfiles/, 'editarPerfiles'],
    [/^\/postulaciones/, 'revisarPostulaciones'],
    [/^\/planner/, 'verPlanner'],
    [/^\/estadisticas/, 'verEstadisticas'],
    [/^\/archivos/, 'verArchivos'],
    [/^\/asistente/, 'verAsistente'],
    [/^\/ajustes/, 'verAjustes'],
    [/^\/m365/, 'configurarM365'],
    [/^\/auditoria/, 'verAuditoria'],
    [/^\/panel/, 'verPanel'],
  ];
  const regla = rutas.find(([patron]) => patron.test(destino));
  return regla && puede(usuario.rol, regla[1]) ? destino : '/panel';
}

// Permisos por rol según el caso (sección 4.3). La UI oculta lo que el rol no puede hacer;
// el backend también lo valida.
export function puede(rol: Rol, accion: Accion): boolean {
  switch (accion) {
    case 'verPanel':
      return true;
    case 'verCandidatos':
      return rol === 'admin' || rol === 'analista' || rol === 'evaluador' || rol === 'jefatura';
    case 'verSolicitudes':
      return rol === 'admin' || rol === 'analista' || rol === 'evaluador' || rol === 'jefatura';
    case 'verPlanner':
      return rol === 'admin' || rol === 'analista' || rol === 'evaluador' || rol === 'jefatura';
    case 'verEstadisticas':
      return rol === 'admin' || rol === 'analista' || rol === 'jefatura';
    case 'verArchivos':
      return rol === 'admin' || rol === 'analista' || rol === 'evaluador' || rol === 'jefatura';
    case 'verAsistente':
      return true;
    case 'verAjustes':
      return true;
    case 'crearSolicitud':
    case 'editarSolicitud':
    case 'crearCandidato':
    case 'editarCandidato':
      return rol === 'admin' || rol === 'analista';
    case 'revisarPostulaciones':
      return rol === 'admin' || rol === 'analista' || rol === 'jefatura';
    case 'eliminarPostulante':
    case 'eliminarCandidato':
      return rol === 'admin';
    case 'editarPerfiles':
      return rol === 'admin' || rol === 'jefatura';
    case 'agendarEntrevista':
      return rol === 'admin' || rol === 'analista' || rol === 'evaluador';
    case 'gestionarRequisiciones':
      return rol === 'admin' || rol === 'analista' || rol === 'jefatura';
    case 'accionRequisicion':
      return rol === 'admin' || rol === 'analista';
    case 'cambiarEstado':
    case 'editarEvaluacion':
      return rol === 'admin' || rol === 'evaluador';
    case 'verM365':
      return rol === 'admin' || rol === 'analista' || rol === 'jefatura';
    case 'verAuditoria':
      return rol === 'admin' || rol === 'jefatura';
    case 'moverPlanner':
      return rol === 'admin' || rol === 'analista' || rol === 'evaluador';
    case 'configurarM365':
      return rol === 'admin';
  }
}
