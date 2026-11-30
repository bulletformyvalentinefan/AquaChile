import { describe, expect, it, vi } from 'vitest';
import { CLAVE_SESION, borrarSesion, guardarSesion, leerSesion } from './sesion';

const USUARIO = { id: 'u1', nombre: 'Ana', correo: 'ana@demo.cl', rol: 'analista' as const };

describe('sesión local', () => {
  it('guarda, lee y borra una sesión válida', () => {
    guardarSesion(USUARIO);
    expect(leerSesion()).toEqual(USUARIO);
    borrarSesion();
    expect(leerSesion()).toBeNull();
  });

  it('ignora JSON inválido y usuarios incompletos', () => {
    localStorage.setItem(CLAVE_SESION, '{no-json');
    expect(leerSesion()).toBeNull();
    localStorage.setItem(CLAVE_SESION, JSON.stringify({ id: 'u1', nombre: 'Ana' }));
    expect(leerSesion()).toBeNull();
    localStorage.setItem(CLAVE_SESION, JSON.stringify({ ...USUARIO, rol: 'superadmin' }));
    expect(leerSesion()).toBeNull();
  });

  it('sigue funcionando si el navegador bloquea el almacenamiento', () => {
    const guardar = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('bloqueado'); });
    const borrar = vi.spyOn(Storage.prototype, 'removeItem').mockImplementation(() => { throw new Error('bloqueado'); });
    const leer = vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw new Error('bloqueado'); });
    expect(() => guardarSesion(USUARIO)).not.toThrow();
    expect(() => borrarSesion()).not.toThrow();
    expect(leerSesion()).toBeNull();
    guardar.mockRestore();
    borrar.mockRestore();
    leer.mockRestore();
  });
});
