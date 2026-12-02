import { createHmac, timingSafeEqual } from 'node:crypto';
import { config } from '../../config.js';

const HORAS_VALIDEZ = 12;

function secreto(): string {
  // En desarrollo/test se permite un secreto fijo; producción lo exige en config.
  return config.sessionSecret || 'dev-session-secret';
}

function firmar(payload: string): string {
  return createHmac('sha256', secreto()).update(payload).digest('base64url');
}

export function firmarToken(usuarioId: string): string {
  const payload = Buffer.from(JSON.stringify({
    sub: usuarioId,
    exp: Math.floor(Date.now() / 1000) + HORAS_VALIDEZ * 3600,
  })).toString('base64url');
  return `${payload}.${firmar(payload)}`;
}

export function verificarToken(token: string): string | null {
  const [payload, firma] = token.split('.');
  if (!payload || !firma) return null;
  const esperada = firmar(payload);
  const a = Buffer.from(firma);
  const b = Buffer.from(esperada);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  try {
    const datos = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as { sub?: string; exp?: number };
    if (!datos.sub || !datos.exp || datos.exp < Math.floor(Date.now() / 1000)) return null;
    return datos.sub;
  } catch {
    return null;
  }
}
