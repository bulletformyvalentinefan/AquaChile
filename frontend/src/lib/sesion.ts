// Persistencia local de la sesión (RF01). Nunca debe romper la app si
// localStorage está bloqueado o el contenido guardado es inválido.
import { ROLES } from './catalogos';
import type { Usuario } from './types';

export const CLAVE_SESION = 'aquachile.sesion';

function esUsuario(valor: unknown): valor is Usuario {
  if (!valor || typeof valor !== 'object') return false;
  const u = valor as Record<string, unknown>;
  return (
    typeof u.id === 'string' &&
    typeof u.nombre === 'string' &&
    typeof u.correo === 'string' &&
    typeof u.rol === 'string' &&
    (ROLES as readonly string[]).includes(u.rol)
  );
}

export function leerSesion(): Usuario | null {
  try {
    const guardado = localStorage.getItem(CLAVE_SESION);
    if (!guardado) return null;
    const valor: unknown = JSON.parse(guardado);
    return esUsuario(valor) ? valor : null;
  } catch {
    return null;
  }
}

export function guardarSesion(usuario: Usuario): void {
  try {
    localStorage.setItem(CLAVE_SESION, JSON.stringify(usuario));
  } catch {
    // Modo privado o almacenamiento bloqueado: la sesión sigue en memoria.
  }
}

export function borrarSesion(): void {
  try {
    localStorage.removeItem(CLAVE_SESION);
  } catch {
    // Nada que limpiar si el almacenamiento no está disponible.
  }
}
