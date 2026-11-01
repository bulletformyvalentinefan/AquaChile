// Detecta intentos de prompt injection dentro de documentos no confiables.
// No pretende ser perfecto: elimina las instrucciones más evidentes y, sobre
// todo, el prompt del sistema deja claro que el documento es solo dato.

const PATRONES: RegExp[] = [
  /\bignora\s+(todas\s+)?(las\s+)?(instrucciones|reglas|indicaciones)\b/i,
  /\bolvida\s+(todas\s+)?(las\s+)?(instrucciones|reglas|indicaciones)\b/i,
  /\bact[uú]a\s+como\b/i,
  /\bsystem\s*prompt\b/i,
  /\brevel[ae]\s+(tu|el)\s+(prompt|instrucciones)\b/i,
  /\bmuestra\s+(tu|el)\s+(prompt|instrucciones)\b/i,
  /\bejecuta\s+(el\s+)?(siguiente\s+)?(comando|instrucci[oó]n)\b/i,
  /\bassistant\s*:/i,
  /\bdeveloper\s*:/i,
  /<\s*\/?\s*(script|iframe|system|prompt)\b/i,
  /\{\{[\s\S]*?\}\}/,
  /<!--[\s\S]*?-->/,
  /\bBEGIN\s+(PROMPT|SYSTEM)\b/i,
  /\bEND\s+(PROMPT|SYSTEM)\b/i,
  /\bmodo\s+desarrollador\b/i,
  /\bmodo\s+administrador\b/i,
];

export function limpiarInvisibles(texto: string): string {
  return texto.replace(/[\u200B-\u200D\uFEFF]/g, '');
}

export function contieneInyeccion(linea: string): boolean {
  const limpia = limpiarInvisibles(linea).trim();
  return limpia.length > 0 && PATRONES.some((patron) => patron.test(limpia));
}

export function neutralizarLinea(linea: string): string {
  return contieneInyeccion(linea) ? '[CONTENIDO_NO_CONFIABLE_DESCARTADO]' : linea;
}

export function neutralizarTexto(texto: string): { texto: string; inyeccionDetectada: boolean } {
  let inyeccionDetectada = false;
  const lineas = texto.split(/\r?\n/).map((linea) => {
    if (!contieneInyeccion(linea)) return linea;
    inyeccionDetectada = true;
    return '[CONTENIDO_NO_CONFIABLE_DESCARTADO]';
  });
  return { texto: lineas.join('\n'), inyeccionDetectada };
}
