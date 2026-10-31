// Límites de peticiones para los endpoints públicos. Se desactivan en tests
// para que las pruebas no dependan del reloj ni del número de llamadas.
import type { Request } from 'express';
import { ipKeyGenerator, rateLimit } from 'express-rate-limit';
import { config } from '../config.js';

const omitirEnTests = () => config.nodeEnv === 'test';

// Cloudflare envía la IP real del cliente en `CF-Connecting-IP`. Usarla evita
// que todos los usuarios compartan el límite cuando el túnel está delante.
function claveCliente(req: Request): string {
  const cabecera = req.headers['cf-connecting-ip'];
  const ipCloudflare = Array.isArray(cabecera) ? cabecera[0] : cabecera;
  return ipKeyGenerator(ipCloudflare?.trim() || req.ip || '0.0.0.0');
}

export const limitadorLogin = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  skip: omitirEnTests,
  keyGenerator: claveCliente,
  message: { error: 'Demasiados intentos de ingreso. Espera unos minutos.' },
});

export const limitadorPublico = rateLimit({
  windowMs: 60 * 1000,
  limit: 30,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  skip: omitirEnTests,
  keyGenerator: claveCliente,
  message: { error: 'Demasiadas solicitudes. Intenta nuevamente en un minuto.' },
});
