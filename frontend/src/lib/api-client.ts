// Capa de datos. Contrato documentado en docs/ARQUITECTURA.md §4.
// Regla IA (REGLAS §3.8): prohibido inventar APIs; sin contrato real se usa
// el mock de fixtures. Si VITE_DATA_MODE=supabase y hay cliente, lee de la BD.

import { seedPostulaciones, seedSolicitudes } from './fixtures';
import { METRICAS_755 } from './constants';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { PostulacionPublica, Solicitud } from './types';

// Mapeo enum BD (Evaluacion_Recibida) → etiqueta UI (ERS §4.4)
const ESTADO_DB_A_UI: Record<string, Solicitud['estado']> = {
  Evaluacion_Recibida: 'Evaluación Recibida',
  Entrevista_Agendada: 'Entrevista Agendada',
  Entrevista_Realizada: 'Entrevista Realizada',
  Informe_Enviado: 'Informe enviado',
};

function mapSolicitud(row: Record<string, unknown>): Solicitud {
  const candidato = row.candidato as { nombre_completo?: string } | null;
  return {
    id: Number(row.id),
    nombre: candidato?.nombre_completo ?? `Candidato ${row.id}`,
    reclutador: String(row.reclutador_asignado ?? ''),
    analista: String(row.analista_solicitante ?? ''),
    origen: (row.origen as Solicitud['origen']) ?? 'EXTERNO',
    familia: String(row.familia_cargo ?? ''),
    cargo: String(row.nombre_cargo ?? ''),
    ubicacion: String(row.ubicacion ?? ''),
    requiereRef: row.requiere_referencias ? 'SÍ' : 'NO',
    ceco: String(row.ceco ?? ''),
    cv: String(row.documento_ref ?? 'CV.pdf'),
    descriptor: 'descriptor.pdf',
    aspectos: String(row.aspectos ?? ''),
    referido: row.referido ? 'SÍ' : 'NO',
    mes: 'septiembre',
    fechaSol: String(row.fecha_solicitud ?? ''),
    fechaEntrev: String(row.fecha_entrevista ?? ''),
    fechaEnvio: String(row.fecha_envio ?? ''),
    categoria: (row.categoria as Solicitud['categoria']) ?? '',
    ajuste: (row.ajuste as Solicitud['ajuste']) ?? '',
    estado: ESTADO_DB_A_UI[String(row.estado)] ?? 'Evaluación Recibida',
    notas: '',
    scores: [3, 3, 3, 3, 3],
    evidencia: '',
    sintesis: '',
    fortalezas: '',
    brechas: '',
  };
}

// id numérico de mock para la UI; en Supabase los id son UUID, así que
// usamos un hash estable a partir del uuid.
function idNumerico(uuid: string): number {
  let h = 0;
  for (let i = 0; i < uuid.length; i++) h = (h * 31 + uuid.charCodeAt(i)) % 1_000_000;
  return 3000 + h;
}

// Inyectar el cliente permite probar el contrato sin red ni credenciales.
export function createApi(supabase: Pick<SupabaseClient, 'from'> | null) {
  async function fetchSolicitudes(): Promise<Solicitud[]> {
    if (supabase) {
      const { data, error } = await supabase
        .from('solicitudes_evaluacion')
        .select('*, candidato:candidatos(nombre_completo)')
        .limit(200);
      if (!error && data) {
        return data.map((r) => {
          const row = r as Record<string, unknown>;
          return { ...mapSolicitud(row), id: idNumerico(String(row.id)) };
        });
      }
    }
    return seedSolicitudes();
  }

  async function fetchPostulaciones(): Promise<PostulacionPublica[]> {
    if (supabase) {
      const { data, error } = await supabase
        .from('postulaciones_publicas')
        .select('id,nombre_completo,cargo_interes,familia_cargo,estado,created_at,expires_at,motivo_rechazo')
        .order('created_at', { ascending: false })
        .limit(100);
      if (!error && data) {
        return data.map((r) => {
          const row = r as Record<string, unknown>;
          return {
            id: String(row.id),
            nombreCompleto: String(row.nombre_completo ?? ''),
            correoHash: '',
            cargoInteres: String(row.cargo_interes ?? ''),
            familiaCargo: String(row.familia_cargo ?? ''),
            cvRef: null,
            estado: String(row.estado ?? 'PENDIENTE') as PostulacionPublica['estado'],
            motivoRechazo: String(row.motivo_rechazo ?? ''),
            ipHash: '',
            createdAt: String(row.created_at ?? ''),
            expiresAt: String(row.expires_at ?? ''),
            decidedBy: '',
            decidedAt: '',
          };
        });
      }
    }
    return seedPostulaciones();
  }

  async function fetchMetricas() {
    return Promise.resolve(METRICAS_755);
  }

  async function enviarPostulacion(payload: {
    nombreCompleto: string;
    correoHash: string;
    cargoInteres: string;
    familiaCargo: string;
    ipHash: string;
  }): Promise<{ ok: boolean }> {
    if (supabase) {
      const { error } = await supabase.from('postulaciones_publicas').insert({
        nombre_completo: payload.nombreCompleto,
        correo_hash: payload.correoHash,
        cargo_interes: payload.cargoInteres,
        familia_cargo: payload.familiaCargo,
        ip_hash: payload.ipHash,
      });
      if (error) return { ok: false };
    }
    return { ok: true };
  }

  return { fetchSolicitudes, fetchPostulaciones, fetchMetricas, enviarPostulacion };
}
