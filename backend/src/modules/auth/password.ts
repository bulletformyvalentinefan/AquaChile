import { randomBytes, scrypt as scryptCb, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';

const scrypt = promisify(scryptCb);

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16).toString('base64url');
  const hash = (await scrypt(password, salt, 64)) as Buffer;
  return `scrypt$${salt}$${hash.toString('base64url')}`;
}

export async function verificarPassword(password: string, guardado: string | null): Promise<boolean> {
  if (!guardado) return false;
  const [algoritmo, salt, hash] = guardado.split('$');
  if (algoritmo !== 'scrypt' || !salt || !hash) return false;
  const esperado = Buffer.from(hash, 'base64url');
  const calculado = (await scrypt(password, salt, esperado.length)) as Buffer;
  return esperado.length === calculado.length && timingSafeEqual(esperado, calculado);
}
