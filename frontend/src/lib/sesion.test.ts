import { describe, expect, it, vi } from 'vitest';
import { CLAVE_SESION, borrarSesion, guardarSesion, leerSesion, leerToken } from './sesion';

const USUARIO = { id: 'u1', nombre: 'Ana', correo: 'ana@demo.cl', rol: 'analista' as const };

describe('sesión local', () => {
  it('guarda, lee y borra la sesión y el token', () => {
    guardarSesion(USUARIO, 'token-test');
    expect(leerSesion()).toEqual(USUARIO);
    expect(leerToken()).toBe('token-test');
    borrarSesion();
    expect(leerSesion()).toBeNull();
    expect(leerToken()).toBeNull();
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
