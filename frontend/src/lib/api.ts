// Mock de API — contrato documentado en docs/ARQUITECTURA.md §4.
// Regla IA (REGLAS §3.8): prohibido inventar APIs; sin red en MVP.
// En fase final estas funciones llaman a Go/Render + Graph.

import { seedPostulaciones, seedSolicitudes } from './fixtures';
import type { PostulacionPublica, Solicitud } from './types';

export async function fetchSolicitudes(): Promise<Solicitud[]> {
  return Promise.resolve(seedSolicitudes());
}

export async function fetchPostulaciones(): Promise<PostulacionPublica[]> {
  return Promise.resolve(seedPostulaciones());
}

export async function fetchMetricas() {
  const { METRICAS_755 } = await import('./constants');
  return Promise.resolve(METRICAS_755);
}

export async function enviarPostulacion(_payload: FormData): Promise<{ ok: true }> {
  return Promise.resolve({ ok: true });
}
