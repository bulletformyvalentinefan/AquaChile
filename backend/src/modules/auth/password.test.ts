import { describe, expect, it } from 'vitest';
import { hashPassword, verificarPassword } from './password.js';

describe('contraseñas', () => {
  it('guarda un hash scrypt y valida la contraseña correcta', async () => {
    const hash = await hashPassword('demo1234');
    expect(hash.startsWith('scrypt$')).toBe(true);
    expect(await verificarPassword('demo1234', hash)).toBe(true);
    expect(await verificarPassword('otra', hash)).toBe(false);
  });

  it('rechaza usuarios sin contraseña o con formato inválido', async () => {
    expect(await verificarPassword('demo1234', null)).toBe(false);
    expect(await verificarPassword('demo1234', 'texto')).toBe(false);
  });
});
