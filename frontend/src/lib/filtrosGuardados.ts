// Vistas de filtros de solicitudes guardadas en el navegador.
// No se guarda la búsqueda libre (`q`): puede contener nombres de candidatos.
import { ESTADOS_SOLICITUD, ETAPAS_PLANNER, FAMILIAS_CARGO } from './catalogos';
import type { FiltrosSolicitud } from './types';

export interface FiltroGuardado {
  nombre: string;
  filtros: FiltrosSolicitud;
  creadoEn: string;
}

export const CLAVE_FILTROS = 'aquachile.solicitudes.filtros';
export const MAX_FILTROS = 10;
export const MAX_NOMBRE = 40;

// Claves que sí se guardan; son criterios de la operación, no datos personales.
const CLAVES = [
  'estado',
  'etapa',
  'familia',
  'responsableId',
  'sinResponsable',
  'estancadas',
  'desde',
  'hasta',
] as const;

const FECHA = /^\d{4}-\d{2}-\d{2}$/;

// Descarta claves no permitidas y valores que ya no existen en los catálogos.
function limpiar(filtros: FiltrosSolicitud): FiltrosSolicitud {
  const salida: Record<string, string> = {};
  for (const clave of CLAVES) {
    const valor = filtros[clave];
    if (typeof valor !== 'string' || !valor) continue;
    if (clave === 'estado' && !(ESTADOS_SOLICITUD as readonly string[]).includes(valor)) continue;
    if (clave === 'etapa' && !(ETAPAS_PLANNER as readonly string[]).includes(valor)) continue;
    if (clave === 'familia' && !(FAMILIAS_CARGO as readonly string[]).includes(valor)) continue;
    if (clave === 'sinResponsable' && valor !== 'true' && valor !== 'false') continue;
    if (clave === 'estancadas' && valor !== 'true') continue;
    if ((clave === 'desde' || clave === 'hasta') && !FECHA.test(valor)) continue;
    salida[clave] = valor;
  }
  return salida as FiltrosSolicitud;
}

function persistir(lista: FiltroGuardado[]): void {
  try {
    localStorage.setItem(CLAVE_FILTROS, JSON.stringify(lista));
  } catch {
    // Modo privado o almacenamiento bloqueado: la vista no se conserva.
  }
}

export function leerFiltrosGuardados(): FiltroGuardado[] {
  try {
    const valor: unknown = JSON.parse(localStorage.getItem(CLAVE_FILTROS) ?? '[]');
    if (!Array.isArray(valor)) return [];
    return valor
      .filter((v): v is FiltroGuardado => {
        if (!v || typeof v !== 'object') return false;
        const f = v as Record<string, unknown>;
        return typeof f.nombre === 'string' && typeof f.creadoEn === 'string';
      })
      .map((v) => ({
        nombre: v.nombre.trim().slice(0, MAX_NOMBRE),
        filtros: limpiar(
          (v.filtros && typeof v.filtros === 'object' ? v.filtros : {}) as FiltrosSolicitud,
        ),
        creadoEn: v.creadoEn,
      }))
      .filter((v) => v.nombre && Object.keys(v.filtros).length > 0)
      .slice(0, MAX_FILTROS);
  } catch {
    return [];
  }
}

// Guarda la vista al inicio; si el nombre ya existe, la reemplaza.
export function agregarFiltroGuardado(
  nombre: string,
  filtros: FiltrosSolicitud,
): FiltroGuardado[] {
  const actuales = leerFiltrosGuardados();
  const nombreLimpio = nombre.trim().slice(0, MAX_NOMBRE);
  const limpios = limpiar(filtros);
  if (!nombreLimpio || !Object.keys(limpios).length) return actuales;
  const lista = [
    { nombre: nombreLimpio, filtros: limpios, creadoEn: new Date().toISOString() },
    ...actuales.filter((f) => f.nombre !== nombreLimpio),
  ].slice(0, MAX_FILTROS);
  persistir(lista);
  return lista;
}

export function eliminarFiltroGuardado(nombre: string): FiltroGuardado[] {
  const lista = leerFiltrosGuardados().filter((f) => f.nombre !== nombre);
  persistir(lista);
  return lista;
}
