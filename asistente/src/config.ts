// Configuración del servicio. Si falta una clave, el servicio arranca pero
// /salud/ready queda en 503 y /chat responde 503 hasta configurarla.
import 'dotenv/config';
import { z } from 'zod';

const booleano = z
  .enum(['true', 'false'])
  .default('true')
  .transform((valor) => valor === 'true');

const esquema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().max(65535).default(8080),

  LLM_CADENA: z
    .string()
    .trim()
    .default('opencode:deepseek-v4.1-flash,openrouter:openai/gpt-4o-mini'),
  GROQ_BASE_URL: z.string().trim().url().default('https://api.groq.com/openai/v1'),
  OPENROUTER_BASE_URL: z.string().trim().url().default('https://openrouter.ai/api/v1'),
  OPENROUTER_SITE_URL: z.string().trim().default('https://aquachile.plop.blog'),
  OPENROUTER_APP_NAME: z.string().trim().default('AquaChile Salmi'),
  GROQ_API_KEY: z.string().trim().optional(),
  OPENROUTER_API_KEY: z.string().trim().optional(),

  // OpenCode Go: gateway de modelos compatible con OpenAI. El modelo se elige
  // en LLM_CADENA como `opencode:<modelo>`; la sesión viaja por cabecera.
  OPENCODE_BASE_URL: z.string().trim().url().default('https://opencode.ai/inference/go/openai/v1'),
  OPENCODE_API_KEY: z.string().trim().optional(),

  ASISTENTE_INTERNAL_TOKEN: z.string().trim().default(''),

  LLM_TIMEOUT_MS: z.coerce.number().int().positive().max(60000).default(55000),
  LLM_MAX_TOKENS: z.coerce.number().int().positive().max(6000).default(4000),

  PERFIL_SOLO_EXPERIENCIA: booleano,
  PERFIL_BLOQUEAR_IDENTIFICADORES: booleano,
  PROMPT_INJECTION_GUARD: booleano,
  PERFIL_SECCIONES_PERMITIDAS: z
    .string()
    .trim()
    .default('experiencia,funciones,responsabilidades,logros,habilidades,competencias,formacion,certificaciones'),
  MAX_CONTEXT_CHARS: z.coerce.number().int().positive().max(50000).default(12000),
  MAX_CV_CHARS: z.coerce.number().int().positive().max(30000).default(8000),
  MAX_HISTORIAL_TURNOS: z.coerce.number().int().positive().max(20).default(6),
});

const resultado = esquema.safeParse(process.env);

if (!resultado.success) {
  const detalle = resultado.error.issues
    .map((issue) => `${issue.path.join('.') || 'config'}: ${issue.message}`)
    .join('; ');
  throw new Error(`Configuración inválida del asistente: ${detalle}`);
}

const entorno = resultado.data;

if (entorno.NODE_ENV === 'production' && !entorno.ASISTENTE_INTERNAL_TOKEN) {
  throw new Error('Falta ASISTENTE_INTERNAL_TOKEN: es obligatorio en producción.');
}

if (entorno.NODE_ENV === 'production' && entorno.ASISTENTE_INTERNAL_TOKEN.length < 32) {
  throw new Error('ASISTENTE_INTERNAL_TOKEN debe tener al menos 32 caracteres en producción.');
}

export const config = {
  nodeEnv: entorno.NODE_ENV,
  port: entorno.PORT,
  llmCadena: entorno.LLM_CADENA,
  groqBaseUrl: entorno.GROQ_BASE_URL.replace(/\/+$/, ''),
  openrouterBaseUrl: entorno.OPENROUTER_BASE_URL.replace(/\/+$/, ''),
  openrouterSiteUrl: entorno.OPENROUTER_SITE_URL,
  openrouterAppName: entorno.OPENROUTER_APP_NAME,
  groqApiKey: entorno.GROQ_API_KEY ?? '',
  openrouterApiKey: entorno.OPENROUTER_API_KEY ?? '',
  opencodeBaseUrl: entorno.OPENCODE_BASE_URL.replace(/\/+$/, ''),
  opencodeApiKey: entorno.OPENCODE_API_KEY ?? '',
  internalToken: entorno.ASISTENTE_INTERNAL_TOKEN,
  timeoutMs: entorno.LLM_TIMEOUT_MS,
  maxTokens: entorno.LLM_MAX_TOKENS,
  perfilSoloExperiencia: entorno.PERFIL_SOLO_EXPERIENCIA,
  perfilBloquearIdentificadores: entorno.PERFIL_BLOQUEAR_IDENTIFICADORES,
  promptInjectionGuard: entorno.PROMPT_INJECTION_GUARD,
  perfilSeccionesPermitidas: entorno.PERFIL_SECCIONES_PERMITIDAS.split(',')
    .map((s) => s.trim())
    .filter(Boolean),
  maxContextChars: entorno.MAX_CONTEXT_CHARS,
  maxCvChars: entorno.MAX_CV_CHARS,
  maxHistorialTurnos: entorno.MAX_HISTORIAL_TURNOS,
};

export function llmConfigurado(): boolean {
  const cadena = config.llmCadena.trim();
  if (!cadena) return false;

  const proveedores = new Set(cadena.split(',').map((parte) => parte.trim().split(':')[0]));
  return [...proveedores].some(
    (proveedor) =>
      (proveedor === 'openrouter' && Boolean(config.openrouterApiKey)) ||
      (proveedor === 'groq' && Boolean(config.groqApiKey)) ||
      (proveedor === 'opencode' && Boolean(config.opencodeApiKey)),
  );
}
