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

// El asistente interno se limita por usuario autenticado (no por el header, que
// el cliente puede rotar). Se usa el id resuelto por cargarSesion/exigirRol.
function usuarioDeSesion(req: Request): string {
  const usuario = (req.res as { locals?: { usuario?: { id?: string } } } | undefined)?.locals?.usuario;
  return usuario?.id?.trim() || '';
}

export const limitadorAsistenteInterno = rateLimit({
  windowMs: 60 * 1000,
  limit: 20,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  skip: omitirEnTests,
  keyGenerator: (req: Request) => usuarioDeSesion(req) || claveCliente(req),
  message: { error: 'Demasiadas consultas al asistente. Espera un momento.' },
});

// Tope diario por usuario para no agotar el presupuesto del LLM desde un rol.
export const limitadorAsistenteInternoDia = rateLimit({
  windowMs: 24 * 60 * 60 * 1000,
  limit: 200,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  skip: omitirEnTests,
  keyGenerator: (req: Request) => usuarioDeSesion(req) || claveCliente(req),
  message: { error: 'Alcanzaste el límite diario del asistente. Intenta mañana.' },
});
