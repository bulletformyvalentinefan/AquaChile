// Acción propuesta por el agente: el usuario decide si se ejecuta.
import { useState } from 'react';
import { Button } from '../ui';
import type { PropuestaAccion } from '../../lib/tiposAsistente';

const ICONOS: Record<string, string> = {
  cambiar_estado: 'swap_horiz',
  mover_planner: 'view_kanban',
  asignar_responsable: 'person_add',
  aceptar_postulacion: 'check_circle',
  rechazar_postulacion: 'cancel',
  rechazar_postulaciones_por_filtro: 'person_remove',
  agendar_entrevista: 'event',
  enviar_correo: 'mail',
  generar_informe: 'description',
  generar_informe_ia: 'auto_awesome',
};

const ETIQUETAS: Record<string, string> = {
  solicitudId: 'Solicitud',
  candidatoId: 'Candidato',
  postulacionId: 'Postulación',
  responsableId: 'Responsable',
  estado: 'Estado',
  etapa: 'Etapa',
  fecha: 'Fecha',
  hora: 'Hora',
  fechaEntrevista: 'Fecha entrevista',
  motivo: 'Motivo',
};

// Nombre legible de la herramienta: el usuario debe saber qué acción confirma.
const NOMBRES: Record<string, string> = {
  cambiar_estado: 'Cambiar estado',
  mover_planner: 'Mover en Planner',
  asignar_responsable: 'Asignar responsable',
  aceptar_postulacion: 'Aceptar postulación',
  rechazar_postulacion: 'Rechazar postulación',
  agendar_entrevista: 'Agendar entrevista',
  enviar_correo: 'Enviar correo',
  generar_informe: 'Generar informe',
  generar_informe_ia: 'Generar informe IA',
};

const DESTRUCTIVAS = new Set(['rechazar_postulacion', 'enviar_correo', 'cambiar_estado', 'generar_informe_ia']);

function humanizar(clave: string): string {
  const texto = clave.replace(/([a-z])([A-Z])/g, '$1 $2').replace(/_/g, ' ').trim();
  return texto ? texto.charAt(0).toUpperCase() + texto.slice(1) : clave;
}

function chipsDetalle(detalle: Record<string, unknown>) {
  return Object.entries(detalle)
    .filter(([, valor]) => ['string', 'number', 'boolean'].includes(typeof valor))
    .map(([clave, valor]) => ({
      clave,
      etiqueta: ETIQUETAS[clave] ?? humanizar(clave),
      valor: String(valor),
    }));
}

export function PropuestaCard({
  propuesta,
  pendiente,
  resolviendo,
  estado,
  onResolver,
}: {
  propuesta: PropuestaAccion;
  pendiente: boolean;
  resolviendo: boolean;
  estado?: string;
  onResolver: (permitir: boolean) => void;
}) {
  // Recuerda la decisión local para rotular Cancelada tras denegar.
  const [decision, setDecision] = useState<'permitir' | 'denegar' | null>(null);
  const expirada = estado === 'expirada' ||
    (pendiente && Number.isFinite(Date.parse(propuesta.expiraEn)) && Date.parse(propuesta.expiraEn) <= Date.now());
  const cancelada = !pendiente && (decision === 'denegar' || estado === 'cancelada');
  const ejecutada = !pendiente && (decision === 'permitir' || estado === 'ejecutada');
  const accionable = pendiente && !expirada;
  const detalle = chipsDetalle(propuesta.detalle ?? {});

  return (
    <div
      className={`mt-2 rounded-xl border p-3 ${
        accionable ? 'border-pendiente bg-pendiente/20' : 'border-line bg-surface'
      }`}
    >
      <div className="flex items-start gap-2">
        <span
          className="material-symbols-rounded mt-0.5 text-[20px] text-ink"
          aria-hidden
        >
          {ICONOS[propuesta.herramienta] ?? 'bolt'}
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-muted">
              Acción propuesta
            </p>
            <span className="inline-flex items-center rounded-full border border-line bg-paper px-2 py-0.5 text-[10px] font-medium text-ink">
              {NOMBRES[propuesta.herramienta] ?? propuesta.herramienta}
            </span>
            <span
              className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-medium ${
                accionable
                  ? 'border-pendiente bg-pendiente text-ink'
                  : expirada
                    ? 'border-line bg-surface text-muted'
                    : cancelada
                      ? 'border-rechazo bg-rechazo text-ink'
                      : 'border-exito bg-exito text-ink'
              }`}
            >
              {accionable ? 'Pendiente' : expirada ? 'Expirada' : cancelada ? 'Cancelada' : ejecutada ? 'Ejecutada' : 'Resuelta'}
            </span>
          </div>
          <p className="mt-1 text-[13px] font-medium leading-snug text-ink">{propuesta.resumen}</p>
          {detalle.length > 0 && (
            <ul className="mt-2 flex flex-wrap gap-1.5">
              {detalle.map((d) => (
                <li
                  key={d.clave}
                  className="inline-flex max-w-full items-center gap-1 rounded-full border border-line bg-paper px-2 py-0.5 text-[10px] text-muted"
                >
                  <span className="font-medium text-ink">{d.etiqueta}</span>
                  <span className="truncate" title={d.valor}>
                    {d.valor}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      {accionable ? (
        <>
          <p className={`mt-2 text-[11px] leading-snug ${DESTRUCTIVAS.has(propuesta.herramienta) ? 'font-medium text-rechazo' : 'text-muted'}`}>
            {DESTRUCTIVAS.has(propuesta.herramienta)
              ? 'Acción con efectos externos o irreversibles. Revisa el detalle antes de permitir.'
              : 'Esto modificará datos del proceso.'}
          </p>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <Button
              sm
              disabled={resolviendo}
              aria-busy={resolviendo || undefined}
              aria-label={`Permitir: ${propuesta.resumen}`}
              onClick={() => {
                setDecision('permitir');
                onResolver(true);
              }}
            >
              Permitir
            </Button>
            <Button
              sm
              variant="ghost"
              disabled={resolviendo}
              aria-label={`Denegar: ${propuesta.resumen}`}
              onClick={() => {
                setDecision('denegar');
                onResolver(false);
              }}
            >
              Denegar
            </Button>
            {resolviendo && (
              <span className="inline-flex items-center gap-1 text-[11px] text-muted">
                <span className="material-symbols-rounded animate-spin text-[14px]" aria-hidden>
                  progress_activity
                </span>
                {decision === 'denegar' ? 'Denegando…' : 'Permitiendo…'}
              </span>
            )}
          </div>
        </>
      ) : (
        <p className="mt-2 text-[11px] text-muted">
          {expirada
            ? 'La propuesta expiró. Pídela de nuevo.'
            : ejecutada
              ? 'Esta acción ya fue ejecutada.'
              : cancelada
                ? 'Esta acción ya fue cancelada.'
                : 'Esta acción ya fue resuelta.'}
        </p>
      )}

      <details className="mt-2 border-t border-line pt-2">
        <summary className="cursor-pointer text-[10px] text-muted">Detalle técnico</summary>
        <pre className="mt-1 max-h-36 overflow-auto whitespace-pre-wrap text-[10px] leading-snug text-muted">
          {JSON.stringify(propuesta.detalle ?? {}, null, 2)}
        </pre>
      </details>
    </div>
  );
}
