import { describe, expect, it } from 'vitest';
import { firmarToken, verificarToken } from './sesion.js';

describe('token de sesión', () => {
  it('firma y valida el id del usuario', () => {
    const token = firmarToken('00000000-0000-4000-8000-000000000001');
    expect(verificarToken(token)).toBe('00000000-0000-4000-8000-000000000001');
  });

  it('rechaza tokens alterados o vacíos', () => {
    const token = firmarToken('u1');
    const [payload] = token.split('.');
    expect(verificarToken(`${payload}.firma-falsa`)).toBeNull();
    expect(verificarToken('')).toBeNull();
  });
});
