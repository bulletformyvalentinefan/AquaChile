// Reglas de negocio puras (sin React ni Supabase) para poder testearlas directo.
import { CATEGORIAS, ESTADOS, FAMILIAS_CARGO } from './constants';
import type { Categoria, Estado, Filtros, Solicitud, SolicitudInput } from './types';

export const SOLICITUD_VACIA: SolicitudInput = {
  reclutador: '',
  candidato: '',
  origen: '',
  familia: '',
  cargo: '',
  ubicacion: '',
  requiereReferencias: false,
  ceco: '',
  cvNombre: '',
  descriptorNombre: '',
  aspectos: '',
  esReferido: false,
};

export type Errores = Partial<Record<keyof SolicitudInput, string>>;

export function validarSolicitud(s: SolicitudInput): Errores {
  const e: Errores = {};
  if (!s.reclutador) e.reclutador = 'Selecciona un reclutador';
  if (s.candidato.trim().length < 3) e.candidato = 'Ingresa el nombre completo';
  if (!s.origen) e.origen = 'Selecciona el origen';
  if (!s.familia) e.familia = 'Selecciona la familia de cargo';
  if (!s.cargo.trim()) e.cargo = 'Ingresa el nombre del cargo';
  if (!s.ubicacion) e.ubicacion = 'Selecciona la ubicación';
  if (!/^\d{3,10}$/.test(s.ceco.trim())) e.ceco = 'El CECO debe ser numérico (3 a 10 dígitos)';
  if (!s.cvNombre) e.cvNombre = 'Adjunta el CV';
  else if (!/\.(pdf|docx?)$/i.test(s.cvNombre)) e.cvNombre = 'El CV debe ser PDF o Word';
  if (!s.descriptorNombre) e.descriptorNombre = 'Adjunta el descriptor de cargo';
  return e;
}

export function esValida(s: SolicitudInput): boolean {
  return Object.keys(validarSolicitud(s)).length === 0;
}

// Normaliza para buscar sin importar tildes ni mayúsculas.
export function normalizar(t: string): string {
  return t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
}

export function filtrarSolicitudes(lista: Solicitud[], f: Filtros): Solicitud[] {
  const q = normalizar(f.texto);
  return lista.filter(
    (s) =>
      (!f.estado || s.estado === f.estado) &&
      (!f.familia || s.familia === f.familia) &&
      (!q || [s.candidato, s.cargo, s.reclutador, s.ceco, s.ubicacion].some((c) => normalizar(c).includes(q))),
  );
}

export function siguienteEstado(e: Estado): Estado | null {
  const i = ESTADOS.indexOf(e);
  return i < ESTADOS.length - 1 ? ESTADOS[i + 1] : null;
}

export function diasEntre(desdeIso: string, hasta: string): number {
  const ms = new Date(hasta.slice(0, 10)).getTime() - new Date(desdeIso.slice(0, 10)).getTime();
  return Math.max(0, Math.round(ms / 86_400_000));
}

export function calcularMetricas(lista: Solicitud[]) {
  const porCategoria = Object.fromEntries(CATEGORIAS.map((c) => [c, 0])) as Record<Categoria, number>;
  const porEstado = Object.fromEntries(ESTADOS.map((e) => [e, 0])) as Record<Estado, number>;
  const tiempos: number[] = [];

  for (const s of lista) {
    porEstado[s.estado]++;
    if (s.categoria) porCategoria[s.categoria]++;
    if (s.fechaEnvio) tiempos.push(diasEntre(s.creadaEn, s.fechaEnvio));
  }

  const porFamilia = FAMILIAS_CARGO.map((familia) => ({
    familia,
    externos: lista.filter((s) => s.familia === familia && s.origen === 'Externo').length,
    internos: lista.filter((s) => s.familia === familia && s.origen === 'Interno').length,
  })).filter((f) => f.externos + f.internos > 0);

  const timingPromedio = tiempos.length ? tiempos.reduce((a, b) => a + b, 0) / tiempos.length : null;

  return { total: lista.length, porCategoria, porEstado, porFamilia, timingPromedio };
}

export function hoyIso(): string {
  return new Date().toISOString().slice(0, 10);
}
