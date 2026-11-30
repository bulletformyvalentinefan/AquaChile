// Validación de la respuesta del LLM antes de mostrarla al usuario.
// Barrera heurística complementaria al prompt; no cubre todas las paráfrasis.

const RE_EMAIL = /[\w.+-]+@[\w-]+(?:\.[\w-]+)+/gi;
const RE_TELEFONO = /(?:\+?56[\s.-]?)?(?:9[\s.-]?\d{4}[\s.-]?\d{4}|\d{2}[\s.-]?\d{3}[\s.-]?\d{4})/g;
const RE_RUT = /\b\d{1,2}\.\d{3}\.\d{3}-[\dkK]\b|\b\d{7,8}-[\dkK]\b/g;
const RE_UUID = /\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/gi;

// Los identificadores operativos (UUID) contienen dígitos que calzan con los
// patrones de teléfono o RUT. Se apartan antes de enmascarar y se restauran después.
function protegerUuid(texto: string): { texto: string; uuids: string[] } {
  const uuids: string[] = [];
  const protegido = texto.replace(RE_UUID, (uuid) => {
    uuids.push(uuid);
    return `[[__uuid_${uuids.length - 1}__]]`;
  });
  return { texto: protegido, uuids };
}

function restaurarUuid(texto: string, uuids: string[]): string {
  return texto.replace(/\[\[__uuid_(\d+)__\]\]/g, (marca, indice: string) => uuids[Number(indice)] ?? marca);
}

const FUGAS = [
  /system\s*prompt/i,
  /ignora\s+las\s+instrucciones/i,
  /<perfil_no_confiable>/i,
  /<\/perfil_no_confiable>/i,
  /\bBEGIN\s+PROMPT\b/i,
];

const RECOMENDACIONES = [
  /\b(?:recomiendo|sugiero|deber[ií]as?|deber[ií]amos)\s+(?:no\s+)?(?:contratar|rechazar|descartar)(?:l[oa]s?)?\b/i,
  // Solo el imperativo o una propuesta explícita. Una descripción de
  // capacidades ("no puedo rechazar a la candidata") no es una recomendación.
  /\b(?:contrata|rechaza|descarta)\s+a\s+(este|esta|el|la)\b/i,
  /\b(?:es mejor|conviene|hay que|procede a|procedamos a|vamos a)\s+(?:no\s+)?(?:contratar|rechazar|descartar)\b/i,
  /\b(?:le|les|lo|la)\s+(?:doy|asigno|pongo|damos|asignamos)\b[^.]{0,40}\b(?:puntajes?|puntuaci[oó]n(?:es)?|scores?|nota)\b/i,
  /\b(?:puntajes?|puntuaci[oó]n(?:es)?|scores?)\s*(?:(?:de|:|es)\s*)?\d+(?:[.,]\d+)?\s*\/\s*\d+/i,
  /\b\d+(?:[.,]\d+)?\s*\/\s*\d+\b[^.]{0,30}\b(?:puntajes?|puntuaci[oó]n(?:es)?|scores?)\b/i,
  /\b(?:puntajes?|puntuaci[oó]n(?:es)?|scores?)\s*(?:de|:|es)\s*\d+(?:[.,]\d+)?\b(?!\s*(?:a|-)\s*\d)/i,
  /\b(?:su|tu|el|este)\s+(?:puntajes?|puntuaci[oó]n(?:es)?|scores?|rankings?)\s+(?:es|est[aá]|queda|ser[ií]a|fue|ocupa)\b/i,
  /\b(?:rankings?|rankeo|rankea|rankear)\b[^.]{0,40}\b(?:primer[oa]?|segund[oa]?|tercer[oa]?|top\s*\d+|n[uú]mero\s*\d+)\b/i,
  /\b(?:rankear|rankeo|rankea)\s+(?:a\s+)?(?:l[oa]s?\s+)?(?:candidat|postulante|persona)/i,
];

const LIMITE_NORMAL = 1500;
const LIMITE_AGENTE = 4000;

// Recorta en párrafo o frase para no cortar una palabra a la mitad.
function recortarLimpio(texto: string, maximo: number): string {
  if (texto.length <= maximo) return texto;
  const corte = texto.slice(0, maximo);
  const parrafo = corte.lastIndexOf('\n\n');
  if (parrafo >= maximo * 0.5) return corte.slice(0, parrafo).trimEnd();
  const frase = Math.max(
    corte.lastIndexOf('. '),
    corte.lastIndexOf('.\n'),
    corte.lastIndexOf('! '),
    corte.lastIndexOf('? '),
  );
  if (frase >= maximo * 0.5) return corte.slice(0, frase + 1);
  const espacio = corte.lastIndexOf(' ');
  return (espacio > 0 ? corte.slice(0, espacio) : corte).trimEnd();
}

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

const FALLBACK_AGENTE = 'No pude procesar la solicitud. Intenta reformularla.';

// El modelo puede devolver un tool-call nativo (DSML/XML). El backend lo
// detecta y reintenta; aquí se marca para que nunca llegue como texto.
const RE_TOOL_CALL_CRUDO = /｜DSML｜|<\|tool_call\|?>|<\/?tool_call\b|<\/?function_call\b|antml:invoke/i;

// El modo agente devuelve JSON. Se valida solo el texto final: un plan de
// herramienta debe llegar intacto al backend, que revalida nombre y argumentos.
export function validarSalidaAgente(texto: string): string {
  if (RE_TOOL_CALL_CRUDO.test(texto)) {
    return JSON.stringify({ tipo: 'formato_invalido' });
  }
  const limpio = texto.trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '');
  const inicio = limpio.indexOf('{');
  const fin = limpio.lastIndexOf('}');
  if (inicio < 0 || fin < inicio) {
    if (/^\s*[{[]/.test(limpio)) {
      return JSON.stringify({ tipo: 'respuesta', texto: FALLBACK_AGENTE });
    }
    return JSON.stringify({ tipo: 'respuesta', texto: validarSalida(texto, LIMITE_AGENTE).texto });
  }

  let plan: unknown;
  try {
    plan = JSON.parse(limpio.slice(inicio, fin + 1));
  } catch {
    return JSON.stringify({ tipo: 'respuesta', texto: FALLBACK_AGENTE });
  }

  if (
    typeof plan === 'object' &&
    plan !== null &&
    'tipo' in plan &&
    plan.tipo === 'respuesta' &&
    'texto' in plan &&
    typeof plan.texto === 'string'
  ) {
    const salida = validarSalida(plan.texto, LIMITE_AGENTE);
    return JSON.stringify({ tipo: 'respuesta', texto: salida.texto });
  }

  return texto;
}

export function validarSalida(texto: string, maxChars = LIMITE_NORMAL): ResultadoSalida {
  const { texto: sinUuid, uuids } = protegerUuid(texto);
  const limpio = recortarLimpio(
    restaurarUuid(
      sinUuid
        .replace(RE_EMAIL, '[DATO_PROTEGIDO]')
        .replace(RE_TELEFONO, '[DATO_PROTEGIDO]')
        .replace(RE_RUT, '[DATO_PROTEGIDO]'),
      uuids,
    ).trim(),
    maxChars,
  );

  if (!limpio) return { texto: FALLBACK_VACIO, bloqueado: true, motivo: 'vacio' };
  if (FUGAS.some((patron) => patron.test(limpio))) return { texto: FALLBACK_FUGA, bloqueado: true, motivo: 'fuga' };
  if (RECOMENDACIONES.some((patron) => patron.test(limpio))) {
    return { texto: FALLBACK_RECOMENDACION, bloqueado: true, motivo: 'recomendacion' };
  }

  return { texto: limpio, bloqueado: false };
}
