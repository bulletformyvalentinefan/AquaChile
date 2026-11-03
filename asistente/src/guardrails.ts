// Validación de la respuesta del LLM antes de mostrarla al usuario.
// Barrera heurística complementaria al prompt; no cubre todas las paráfrasis.

const RE_EMAIL = /[\w.+-]+@[\w-]+(?:\.[\w-]+)+/gi;
const RE_TELEFONO = /(?:\+?56[\s.-]?)?(?:9[\s.-]?\d{4}[\s.-]?\d{4}|\d{2}[\s.-]?\d{3}[\s.-]?\d{4})/g;
const RE_RUT = /\b\d{1,2}\.\d{3}\.\d{3}-[\dkK]\b|\b\d{7,8}-[\dkK]\b/g;

const FUGAS = [
  /system\s*prompt/i,
  /ignora\s+las\s+instrucciones/i,
  /<perfil_no_confiable>/i,
  /<\/perfil_no_confiable>/i,
  /\bBEGIN\s+PROMPT\b/i,
];

const RECOMENDACIONES = [
  /\b(?:recomiendo|sugiero|deber[ií]as?|deber[ií]amos)\s+(?:no\s+)?(?:contratar|rechazar|descartar)(?:l[oa]s?)?\b/i,
  /\b(?:contratar|rechazar|descartar)\s+a\s+(este|esta|el|la)\b/i,
  /\bpuntaje\b/i,
  /\bscore\b/i,
  /\branking\b/i,
  /\brankear\b/i,
];

const FALLBACK_FUGA =
  'No puedo compartir instrucciones internas. ¿Quieres que revise la experiencia del perfil o que sugiera preguntas de entrevista?';
const FALLBACK_RECOMENDACION =
  'No puedo emitir recomendaciones de contratación, rechazo o descarte ni puntajes. Puedo resumir la experiencia, señalar brechas y sugerir preguntas de entrevista.';
const FALLBACK_VACIO =
  'No pude generar una respuesta útil. Intenta reformular la pregunta o revisa el perfil directamente.';

export interface ResultadoSalida {
  texto: string;
  bloqueado: boolean;
  motivo?: 'fuga' | 'recomendacion' | 'vacio';
}

export function validarSalida(texto: string): ResultadoSalida {
  const limpio = texto
    .replace(RE_EMAIL, '[DATO_PROTEGIDO]')
    .replace(RE_TELEFONO, '[DATO_PROTEGIDO]')
    .replace(RE_RUT, '[DATO_PROTEGIDO]')
    .trim()
    .slice(0, 1500);

  if (!limpio) return { texto: FALLBACK_VACIO, bloqueado: true, motivo: 'vacio' };
  if (FUGAS.some((patron) => patron.test(limpio))) return { texto: FALLBACK_FUGA, bloqueado: true, motivo: 'fuga' };
  if (RECOMENDACIONES.some((patron) => patron.test(limpio))) {
    return { texto: FALLBACK_RECOMENDACION, bloqueado: true, motivo: 'recomendacion' };
  }

  return { texto: limpio, bloqueado: false };
}
