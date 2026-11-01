// Configuración del backend validada al arrancar. Si una variable obligatoria
// falta o tiene un formato inválido, el proceso falla con un mensaje claro en
// vez de arrancar a medias.
import 'dotenv/config';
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
  // Número de proxies de confianza delante de Express (Traefik = 1).
  TRUST_PROXY: z.coerce.number().int().min(0).max(10).default(0),
  ASISTENTE_URL: urlOpcionalAsistente,
  ASISTENTE_INTERNAL_TOKEN: z.string().trim().default(''),
  ASISTENTE_TIMEOUT_MS: z.coerce.number().int().positive().max(60000).default(30000),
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

export const config = {
  nodeEnv: entorno.NODE_ENV,
  esProduccion,
  port: entorno.PORT,
  databaseUrl: entorno.DATABASE_URL ?? '',
  corsOrigenes: leerOrigenes(entorno.CORS_ORIGIN),
  trustProxy: entorno.TRUST_PROXY,
  asistenteUrl: entorno.ASISTENTE_URL ?? '',
  asistenteToken: entorno.ASISTENTE_INTERNAL_TOKEN,
  asistenteTimeoutMs: entorno.ASISTENTE_TIMEOUT_MS,
};
