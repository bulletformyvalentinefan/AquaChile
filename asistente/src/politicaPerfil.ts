// Sanitiza el perfil antes de que llegue al LLM:
// - enmascara datos personales e identificadores;
// - conserva la experiencia, formación y habilidades;
// - descarta secciones personales y líneas con instrucciones.
import { contieneInyeccion, limpiarInvisibles } from './promptInjection.js';
import type { PerfilEntrada, PerfilSeguro } from './tipos.js';

const RE_EMAIL = /[\w.+-]+@[\w-]+(?:\.[\w-]+)+/gi;
const RE_TELEFONO = /(?:\+?56[\s.-]?)?(?:9[\s.-]?\d{4}[\s.-]?\d{4}|\d{2}[\s.-]?\d{3}[\s.-]?\d{4})/g;
const RE_RUT = /\b\d{1,2}\.\d{3}\.\d{3}-[\dkK]\b|\b\d{7,8}-[\dkK]\b/g;
const RE_URL = /\b(?:https?:\/\/|www\.)\S+/gi;

// Líneas que empiezan con un identificador numérico (RUT, fono, ID).
// No confundir con "3 años de experiencia", que sí se conserva.
const RE_LINEA_IDENTIFICADOR = /^\s*\d{5,}[\d.\-kK]*\s*[:.-]\s*/m;

// Campos que no deben llegar al modelo.
const RE_CAMPO_SENSIBLE =
  /^\s*(rut|run|correo|e-?mail|tel[eé]fono|fono|celular|direcci[oó]n|domicilio|comuna|ciudad|provincia|regi[oó]n|pa[ií]s|nombre|fecha\s+de\s+nacimiento|nacimiento|edad|nacionalidad|estado\s+civil|religi[oó]n|salud|discapacidad|g[eé]nero|sexo|foto|fotograf[ií]a|contacto|referencias|datos\s+personales|informaci[oó]n\s+personal)\s*:/i;

const SECCIONES_PERMITIDAS = [
  'experiencia',
  'experiencia laboral',
  'experiencia profesional',
  'trayectoria',
  'funciones',
  'responsabilidades',
  'logros',
  'habilidades',
  'competencias',
  'formacion',
  'formación',
  'educacion',
  'educación',
  'certificaciones',
  'cursos',
];

const SECCIONES_BLOQUEADAS = [
  'datos personales',
  'informacion personal',
  'información personal',
  'datos de contacto',
  'contacto',
  'referencias',
  'intereses',
  'datos adicionales',
];

type Seccion = 'permitida' | 'bloqueada' | null;

function normalizarComparacion(texto: string): string {
  return texto
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[:\-–—]+$/g, '')
    .trim()
    .toLowerCase();
}

function clasificarSeccion(linea: string, permitidas: string[] = SECCIONES_PERMITIDAS): Seccion {
  const limpia = normalizarComparacion(linea);
  if (!limpia) return null;

  const palabras = limpia.split(/\s+/);
  // Un encabezado razonable: 1 a 5 palabras y sin punto final de oración.
  if (palabras.length > 5 || /[.!?]$/.test(linea.trim())) return null;

  const permitidasNormalizadas = permitidas.map(normalizarComparacion).filter(Boolean);
  if (SECCIONES_BLOQUEADAS.some((s) => limpia === s || limpia.startsWith(`${s} `))) return 'bloqueada';
  if (permitidasNormalizadas.some((s) => limpia === s || limpia.startsWith(`${s} `))) return 'permitida';
  return null;
}

function escaparRegex(texto: string): string {
  return texto.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

// Límites Unicode para no confundir nombres cortos con fragmentos de palabras.
function enmascararNombre(linea: string, nombre: string | null | undefined, reemplazo: string): string {
  if (!nombre) return linea;
  const limpio = limpiarInvisibles(nombre).normalize('NFKC').trim();
  if (!limpio) return linea;

  const variantes = new Set<string>([limpio]);
  for (const parte of limpio.match(/[\p{L}\p{M}]+/gu) ?? []) {
    if ([...parte].length >= 2 && !/^(de|del|la|las|los|el)$/iu.test(parte)) variantes.add(parte);
  }

  const alternativas = [...variantes]
    .sort((a, b) => b.length - a.length)
    .map(escaparRegex).join('|');
  return linea.replace(
    new RegExp(`(?<![\\p{L}\\p{M}\\p{N}_])(?:${alternativas})(?![\\p{L}\\p{M}\\p{N}_])`, 'giu'),
    reemplazo,
  );
}

function enmascararTokens(linea: string): { linea: string; cambio: boolean } {
  const original = linea;
  const limpia = linea
    .replace(RE_EMAIL, '[CONTACTO]')
    .replace(RE_TELEFONO, '[CONTACTO]')
    .replace(RE_RUT, '[ID]')
    .replace(RE_URL, '[ENLACE]');
  return { linea: limpia, cambio: limpia !== original };
}

export interface ResultadoTexto {
  texto: string;
  descartado: string[];
  inyeccionDetectada: boolean;
}

export interface OpcionesSanitizar {
  candidato?: string | null;
  responsable?: string | null;
  maxCaracteres?: number;
  soloExperiencia?: boolean;
  bloquearIdentificadores?: boolean;
  guardInjection?: boolean;
  seccionesPermitidas?: string[];
}

export function sanitizarTexto(
  texto: string | null | undefined,
  opciones: OpcionesSanitizar = {},
): ResultadoTexto {
  if (!texto) return { texto: '', descartado: [], inyeccionDetectada: false };

  const maxCaracteres = opciones.maxCaracteres ?? 8000;
  const soloExperiencia = opciones.soloExperiencia ?? true;
  const bloquearIdentificadores = opciones.bloquearIdentificadores ?? true;
  const guardInjection = opciones.guardInjection ?? true;
  const normalizado = limpiarInvisibles(texto)
    .normalize('NFKC')
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, ' ');

  const salida: string[] = [];
  const descartado = new Set<string>();
  let seccionActual: Seccion = null;
  let inyeccionDetectada = false;

  for (const original of normalizado.split(/\r?\n/)) {
    let linea = original.trim();
    if (!linea) continue;

    const seccion = clasificarSeccion(linea, opciones.seccionesPermitidas);
    if (seccion) {
      seccionActual = seccion;
      if (seccion === 'bloqueada' && soloExperiencia) {
        descartado.add('datos personales o secciones no permitidas');
        continue;
      }
    }

    if (seccionActual === 'bloqueada' && soloExperiencia) continue;

    if (guardInjection && contieneInyeccion(linea)) {
      inyeccionDetectada = true;
      descartado.add('instrucciones dentro del documento');
      salida.push('[CONTENIDO_NO_CONFIABLE_DESCARTADO]');
      continue;
    }

    if (RE_CAMPO_SENSIBLE.test(linea)) {
      descartado.add('campos personales');
      continue;
    }

    if (bloquearIdentificadores && RE_LINEA_IDENTIFICADOR.test(linea)) {
      descartado.add('identificadores numéricos');
      continue;
    }

    const tokens = enmascararTokens(linea);
    linea = tokens.linea;
    if (tokens.cambio) descartado.add('contacto o identificadores');

    linea = enmascararNombre(linea, opciones.candidato, '[CANDIDATO]');
    linea = enmascararNombre(linea, opciones.responsable, '[RESPONSABLE]');

    // Si solo quedaron placeholders, no aporta contexto.
    if (/^(\[[A-ZÁÉÍÓÚÑ_]+\]\s*)+$/.test(linea)) {
      descartado.add('línea sin contenido útil');
      continue;
    }

    salida.push(linea);
  }

  return {
    texto: salida.join('\n').slice(0, maxCaracteres),
    descartado: [...descartado],
    inyeccionDetectada,
  };
}

// Los UUID son identificadores operativos necesarios para que el agente llame
// herramientas. Se protegen antes del enmascarado de teléfonos porque una
// secuencia de dígitos de un UUID puede confundirse con un fono.
const RE_UUID = /\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/gi;

// Enmascarado ligero para mensajes del usuario e historial. No intenta
// interpretar secciones: solo evita que correos, teléfonos, RUT o IDs viajen
// al proveedor del LLM.
export function enmascararDatosSensibles(texto: string): string {
  const uuids: string[] = [];
  const protegido = limpiarInvisibles(texto).replace(RE_UUID, (uuid) => {
    uuids.push(uuid);
    return `__UUID_${uuids.length - 1}__`;
  });
  return protegido
    .replace(RE_EMAIL, '[CONTACTO]')
    .replace(RE_TELEFONO, '[CONTACTO]')
    .replace(RE_RUT, '[ID]')
    .replace(RE_LINEA_IDENTIFICADOR, '[ID] ')
    .replace(RE_URL, '[ENLACE]')
    .replace(/__UUID_(\d+)__/g, (_m, indice) => uuids[Number(indice)] ?? '[UUID]');
}

function campoLimpiado(valor: string | null | undefined, max = 160): string {
  if (!valor) return '';
  const limpio = limpiarInvisibles(valor).replace(RE_EMAIL, '[CONTACTO]').replace(RE_TELEFONO, '[CONTACTO]').replace(RE_RUT, '[ID]');
  return limpio.trim().slice(0, max);
}

export function sanitizarPerfil(
  perfil: PerfilEntrada,
  maxCvCaracteres = 8000,
  opciones: Omit<OpcionesSanitizar, 'candidato' | 'responsable' | 'maxCaracteres'> = {},
): PerfilSeguro {
  const cv = sanitizarTexto(perfil.cvTexto, {
    ...opciones,
    candidato: perfil.candidatoNombre,
    responsable: perfil.responsable,
    maxCaracteres: maxCvCaracteres,
  });
  const observaciones = sanitizarTexto(perfil.observaciones, {
    ...opciones,
    candidato: perfil.candidatoNombre,
    responsable: perfil.responsable,
    maxCaracteres: 1000,
  });
  // Los archivos son contexto de la carpeta: se conservan nombres y texto,
  // pero se aplican las mismas protecciones de PII e inyección.
  const documentos = sanitizarTexto(perfil.documentos, {
    ...opciones,
    soloExperiencia: false,
    candidato: perfil.candidatoNombre,
    responsable: perfil.responsable,
    maxCaracteres: 12000,
  });

  const descartado = [...new Set([...cv.descartado, ...observaciones.descartado, ...documentos.descartado])];

  return {
    cargo: campoLimpiado(perfil.cargo),
    familiaCargo: campoLimpiado(perfil.familiaCargo),
    estado: campoLimpiado(perfil.estado),
    responsable: perfil.responsable ? '[RESPONSABLE]' : 'Sin asignar',
    observaciones: observaciones.texto,
    cv: cv.texto,
    documentos: documentos.texto,
    descartado,
    inyeccionDetectada: cv.inyeccionDetectada || observaciones.inyeccionDetectada || documentos.inyeccionDetectada,
  };
}
