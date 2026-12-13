// Configuración del backend validada al arrancar. Si una variable obligatoria
// falta o tiene un formato inválido, el proceso falla con un mensaje claro en
// vez de arrancar a medias.
import 'dotenv/config';
import { createHash } from 'node:crypto';
import { isIP } from 'node:net';
import { z } from 'zod';

const urlOpcional = z.preprocess(
  (valor) => (typeof valor === 'string' && valor.trim() === '' ? undefined : valor),
  z.string().trim().url({ error: 'DATABASE_URL debe ser una URL de PostgreSQL' }).optional(),
);

const urlOpcionalAsistente = z.preprocess(
  (valor) => (typeof valor === 'string' && valor.trim() === '' ? undefined : valor),
  z.string().trim().url({ error: 'ASISTENTE_URL debe ser una URL' }).optional(),
);

const esquema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().max(65535).default(3000),
  DATABASE_URL: urlOpcional,
  CORS_ORIGIN: z.string().trim().default(''),
  // IP/CIDR explícitos. No confiar en saltos: las rutas al origen pueden variar.
  TRUST_PROXY: z.string().trim().default('').transform((valor) =>
    valor === '0' || !valor ? [] : valor.split(',').map((ip) => ip.trim()),
  ).refine((redes) => redes.every((red) => {
    const partes = red.split('/');
    const version = isIP(partes[0]);
    if (!version || partes.length > 2) return false;
    if (partes.length === 1) return true;
    return /^\d+$/.test(partes[1]) && Number(partes[1]) > 0 && Number(partes[1]) <= (version === 4 ? 32 : 128);
  }), { error: 'TRUST_PROXY requiere IP/CIDR explícitos separados por coma; no admite número de saltos ni redes /0' }),
  ASISTENTE_URL: urlOpcionalAsistente,
  ASISTENTE_INTERNAL_TOKEN: z.string().trim().default(''),
  ASISTENTE_TIMEOUT_MS: z.coerce.number().int().positive().max(60000).default(60000),
  // Microsoft Graph (M365). En producción las tres son obligatorias.
  AZURE_TENANT_ID: z.string().trim().default(''),
  AZURE_CLIENT_ID: z.string().trim().default(''),
  AZURE_CLIENT_SECRET: z.string().trim().default(''),
  // Correo transaccional con la API HTTP de Brevo. Sin BREVO_API_KEY el
  // mensaje solo se registra en el log (modo demo).
  BREVO_API_KEY: z.string().trim().default(''),
  BREVO_DOMINIO: z
    .string()
    .trim()
    .default('aquachile.plop.blog')
    .refine((valor) => /^[a-z0-9.-]+\.[a-z]{2,}$/i.test(valor), { error: 'BREVO_DOMINIO debe ser un dominio' }),
  MAIL_REPLY_TO: z.string().trim().default(''),
  // Buzón real que figura como ORGANIZER del .ics (recibe los RSVP).
  MAIL_ORGANIZADOR: z.string().trim().default(''),
  // Tope diario por debajo de los 300 créditos del plan free de Brevo.
  MAIL_MAX_DIARIO: z.coerce.number().int().positive().max(300).default(280),
  // Evita que un entorno local con BREVO_API_KEY mande correos reales.
  MAIL_ENVIAR_REAL: z.enum(['true', 'false']).default('false').transform((valor) => valor === 'true'),
  // Token del webhook de eventos de Brevo (va en la URL).
  BREVO_WEBHOOK_TOKEN: z.string().trim().default(''),
  MAIL_TIMEOUT_MS: z.coerce.number().int().positive().max(60000).default(10000),
  // Cloudflare Turnstile en el formulario público de postulación.
  TURNSTILE_SECRET_KEY: z.string().trim().default(''),
  // Firma de la sesión interna. Obligatoria en producción.
  SESSION_SECRET: z.string().trim().default(''),
  // Validez del token de sesión en horas.
  SESSION_HORAS: z.coerce.number().int().min(1).max(168).default(12),
  // Tamaño máximo del pool de conexiones a PostgreSQL.
  PG_POOL_MAX: z.coerce.number().int().min(1).max(50).default(5),
  GRAPH_WEBHOOK_URL: z.preprocess(
    (valor) => (typeof valor === 'string' && valor.trim() === '' ? undefined : valor),
    z.string().trim().url({ error: 'GRAPH_WEBHOOK_URL debe ser una URL' }).optional(),
  ),
  GRAPH_WEBHOOK_CLIENT_STATE: z.string().trim().default(''),
});

const resultado = esquema.safeParse(process.env);

if (!resultado.success) {
  const detalle = resultado.error.issues
    .map((issue) => `${issue.path.join('.') || 'config'}: ${issue.message}`)
    .join('; ');
  throw new Error(`Configuración inválida: ${detalle}`);
}

const entorno = resultado.data;
const esProduccion = entorno.NODE_ENV === 'production';

if (esProduccion && !entorno.DATABASE_URL) {
  throw new Error('Falta DATABASE_URL: es obligatoria en producción.');
}

if (entorno.DATABASE_URL && !/^postgres(ql)?:\/\//i.test(entorno.DATABASE_URL)) {
  throw new Error('DATABASE_URL debe empezar con postgresql:// o postgres://');
}

if (esProduccion && entorno.ASISTENTE_URL && !entorno.ASISTENTE_INTERNAL_TOKEN) {
  throw new Error('Falta ASISTENTE_INTERNAL_TOKEN: es obligatorio si ASISTENTE_URL está configurada en producción.');
}

if (esProduccion && (!entorno.AZURE_TENANT_ID || !entorno.AZURE_CLIENT_ID || !entorno.AZURE_CLIENT_SECRET)) {
  throw new Error('Faltan credenciales de Microsoft Graph (AZURE_TENANT_ID, AZURE_CLIENT_ID y AZURE_CLIENT_SECRET) en producción.');
}

if (esProduccion && !entorno.SESSION_SECRET) {
  throw new Error('Falta SESSION_SECRET: es obligatoria para firmar las sesiones en producción.');
}

function leerOrigenes(valor: string): string[] {
  const origenes = valor
    .split(',')
    .map((origen) => origen.trim().replace(/\/+$/, ''))
    .filter(Boolean);

  for (const origen of origenes) {
    if (origen === '*') {
      throw new Error('CORS_ORIGIN no admite "*": indica los orígenes exactos separados por coma.');
    }
    let url: URL;
    try {
      url = new URL(origen);
    } catch {
      throw new Error(`CORS_ORIGIN contiene un origen inválido: ${origen}`);
    }
    if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password || url.pathname !== '/' || url.search || url.hash) {
      throw new Error(`CORS_ORIGIN debe ser un origen http(s) sin ruta ni credenciales: ${origen}`);
    }
  }

  return origenes;
}

const corsOrigenes = leerOrigenes(entorno.CORS_ORIGIN);
const graphWebhookUrl = entorno.GRAPH_WEBHOOK_URL
  ?? (corsOrigenes[0] ? `${corsOrigenes[0]}/api/webhooks/graph` : '');
const graphWebhookClientState = entorno.GRAPH_WEBHOOK_CLIENT_STATE
  || (entorno.AZURE_CLIENT_SECRET
    ? createHash('sha256').update(`${entorno.AZURE_TENANT_ID}:${entorno.AZURE_CLIENT_SECRET}`).digest('hex')
    : '');

export const config = {
  nodeEnv: entorno.NODE_ENV,
  esProduccion,
  port: entorno.PORT,
  databaseUrl: entorno.DATABASE_URL ?? '',
  corsOrigenes,
  trustProxy: entorno.TRUST_PROXY,
  asistenteUrl: entorno.ASISTENTE_URL ?? '',
  asistenteToken: entorno.ASISTENTE_INTERNAL_TOKEN,
  asistenteTimeoutMs: entorno.ASISTENTE_TIMEOUT_MS,
  azureTenantId: entorno.AZURE_TENANT_ID,
  azureClientId: entorno.AZURE_CLIENT_ID,
  azureClientSecret: entorno.AZURE_CLIENT_SECRET,
  graphWebhookUrl,
  graphWebhookClientState,
  mailApiKey: entorno.BREVO_API_KEY,
  mailDominio: entorno.BREVO_DOMINIO,
  mailReplyTo: entorno.MAIL_REPLY_TO,
  mailOrganizador: entorno.MAIL_ORGANIZADOR || entorno.MAIL_REPLY_TO,
  mailMaxDiario: entorno.MAIL_MAX_DIARIO,
  mailEnviarReal: entorno.MAIL_ENVIAR_REAL,
  brevoWebhookToken: entorno.BREVO_WEBHOOK_TOKEN,
  mailTimeoutMs: entorno.MAIL_TIMEOUT_MS,
  turnstileSecret: entorno.TURNSTILE_SECRET_KEY,
  sessionSecret: entorno.SESSION_SECRET,
  sessionHoras: entorno.SESSION_HORAS,
  poolMax: entorno.PG_POOL_MAX,
  appUrl: corsOrigenes[0] ?? '',
};
