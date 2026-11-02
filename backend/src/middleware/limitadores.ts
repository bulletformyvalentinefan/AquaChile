// Límites de peticiones para los endpoints públicos. Se desactivan en tests
// para que las pruebas no dependan del reloj ni del número de llamadas.
import type { Request } from 'express';
import { ipKeyGenerator, rateLimit } from 'express-rate-limit';
import { config } from '../config.js';

const omitirEnTests = () => config.nodeEnv === 'test';

// Express solo acepta X-Forwarded-For desde los proxies IP/CIDR configurados.
// CF-Connecting-IP no es una fuente de identidad para conexiones al origen.
function claveCliente(req: Request): string {
  return ipKeyGenerator(req.ip || req.socket.remoteAddress || '0.0.0.0');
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

// El asistente público es anónimo: límites estrictos por IP y un tope diario.
export const limitadorAsistentePublicoMinuto = rateLimit({
  windowMs: 60 * 1000,
  limit: 10,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  skip: omitirEnTests,
  keyGenerator: claveCliente,
  message: { error: 'Demasiados mensajes. Espera un minuto antes de volver a preguntar.' },
});

export const limitadorAsistentePublicoDia = rateLimit({
  windowMs: 24 * 60 * 60 * 1000,
  limit: 40,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  skip: omitirEnTests,
  keyGenerator: claveCliente,
  message: { error: 'Alcanzaste el límite diario del asistente. Intenta mañana o revisa las preguntas frecuentes.' },
});

// El asistente interno se limita por usuario, no por IP compartida.
export const limitadorAsistenteInterno = rateLimit({
  windowMs: 60 * 1000,
  limit: 20,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  skip: omitirEnTests,
  keyGenerator: (req: Request) => req.get('x-usuario-id')?.trim() || claveCliente(req),
  message: { error: 'Demasiadas consultas al asistente. Espera un momento.' },
});
