// Autorización en la interfaz. Solo decide qué se muestra y qué rutas se
// abren: la autorización real la aplica la API Go en cada petición, así que
// cambiar el estado del navegador no concede permisos de servidor (DEV-01).

import type { Permiso, Rol, Usuario } from './types';

/**
 * Espejo de la matriz de domain/permiso.go. Solo se usa en modo demo
 * (fixtures); en modo API los permisos llegan de GET /api/me.
 */
export const PERMISOS_POR_ROL: Record<Rol, Permiso[]> = {
  analista: [
    'solicitud:crear',
    'solicitud:ver_propias',
    'solicitud:asignar',
    'solicitud:transicionar',
    'postulacion:aceptar',
    'postulacion:rechazar',
    'metricas:ver',
  ],
  evaluador: ['solicitud:ver_propias', 'solicitud:transicionar', 'evaluacion:guardar', 'evaluacion:aprobar'],
  jefatura: ['solicitud:ver_todas', 'auditoria:ver', 'metricas:ver'],
  admin: [
    'solicitud:crear',
    'solicitud:ver_propias',
    'solicitud:ver_todas',
    'solicitud:asignar',
    'solicitud:transicionar',
    'postulacion:aceptar',
    'postulacion:rechazar',
    'evaluacion:guardar',
    'evaluacion:aprobar',
    'auditoria:ver',
    'metricas:ver',
    'usuarios:gestionar',
  ],
};

export const ROLES: Rol[] = ['analista', 'evaluador', 'jefatura', 'admin'];

/** Usuario ficticio del modo demo. Nunca se usa con la API real. */
export function usuarioDemo(rol: Rol): Usuario {
  return {
    id: `00000000-0000-4000-8000-0000000000${(ROLES.indexOf(rol) + 1).toString().padStart(2, '0')}`,
    email: `${rol}@aquademo.cl`,
    nombre: `Demo ${rol}`,
    rol,
    permisos: [...PERMISOS_POR_ROL[rol]],
  };
}

/** Indica si la sesión tiene el permiso. Sin sesión, nunca. */
export function puede(usuario: Usuario | null, permiso: Permiso): boolean {
  return !!usuario && usuario.permisos.includes(permiso);
}

/** Indica si tiene al menos uno de los permisos (lista vacía = solo sesión). */
export function puedeAlguno(usuario: Usuario | null, permisos: readonly Permiso[]): boolean {
  if (!usuario) return false;
  return permisos.length === 0 || permisos.some((permiso) => usuario.permisos.includes(permiso));
}

/** Rutas internas y el permiso (cualquiera de la lista) que exigen. */
export const RUTAS_INTERNAS: { ruta: string; permisos: Permiso[] }[] = [
  { ruta: '/', permisos: [] },
  { ruta: '/solicitud/nueva', permisos: ['solicitud:crear'] },
  { ruta: '/bandeja', permisos: [] },
  { ruta: '/triaje', permisos: ['postulacion:aceptar'] },
  { ruta: '/planner', permisos: [] },
  { ruta: '/archivos', permisos: [] },
  { ruta: '/metricas', permisos: ['metricas:ver'] },
  { ruta: '/admin', permisos: ['auditoria:ver', 'usuarios:gestionar'] },
];

/** Permisos que exige una ruta interna; null si la ruta no existe. */
export function permisosDeRuta(pathname: string): Permiso[] | null {
  const ruta = RUTAS_INTERNAS.find((item) => item.ruta === pathname);
  return ruta ? ruta.permisos : null;
}

/** Indica si la sesión puede abrir la ruta interna. */
export function puedeEntrar(usuario: Usuario | null, pathname: string): boolean {
  const permisos = permisosDeRuta(pathname) ?? [];
  return puedeAlguno(usuario, permisos);
}

/**
 * Destino seguro tras el login. Solo acepta rutas internas relativas: evita
 * redirecciones abiertas (?next=//sitio-externo) y volver a /login.
 */
export function destinoTrasLogin(next: string | null | undefined): string {
  if (!next || !next.startsWith('/') || next.startsWith('//') || next.startsWith('/\\')) return '/';
  const ruta = next.split(/[?#]/)[0];
  if (ruta === '/login' || ruta === '/postular') return '/';
  return next;
}
