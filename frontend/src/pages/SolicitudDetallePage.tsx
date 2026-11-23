// Detalle de una solicitud: resumen, evaluación y comunicaciones.
import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { mensajeError } from '../api/cliente';
import { apiNotificaciones } from '../api/notificaciones';
import { apiSolicitudes } from '../api/solicitudes';
import { apiUsuarios } from '../api/usuarios';
import { EvaluacionSeccion } from '../components/EvaluacionSeccion';
import {
  Alert,
  Button,
  Card,
  CardTitle,
  Chip,
  Dato,
  Empty,
  EstadoChip,
  Field,
  PageHeader,
  Select,
  Textarea,
  toneEstado,
} from '../components/ui';
import { puede, useSesion } from '../context/SesionContext';
import { ESTADOS_SOLICITUD } from '../lib/catalogos';
import type { EstadoSolicitud, Mensaje, Solicitud } from '../lib/types';
import { useCarga } from '../lib/useCarga';

type Pestana = 'resumen' | 'evaluacion' | 'comunicaciones';

const PESTANAS: { id: Pestana; label: string }[] = [
  { id: 'resumen', label: 'Resumen' },
  { id: 'evaluacion', label: 'Evaluación' },
  { id: 'comunicaciones', label: 'Comunicaciones' },
];

// Devuelve los estados a los que se puede pasar desde el estado actual.
// El cierre ocurre al completar la evaluacion, no mediante un cambio manual.
function siguientes(estado: EstadoSolicitud): EstadoSolicitud[] {
  if (estado === 'Pendiente') return ['En proceso'];
  if (estado === 'En proceso') return ['Pendiente'];
  return [];
}

// Detalle de una solicitud: resumen, evaluación y comunicaciones.
export function SolicitudDetallePage() {
  const { id = '' } = useParams();
  const { usuario } = useSesion();
  const rol = usuario?.rol ?? 'jefatura';
  const { datos: s, setDatos, cargando, error, recargar } = useCarga(() => apiSolicitudes.obtener(id), [id]);
  const { datos: mensajes } = useCarga(() => apiNotificaciones.listar({ solicitudId: id }), [id]);
  const [pestana, setPestana] = useState<Pestana>('resumen');

  if (cargando) return <Empty>Cargando…</Empty>;
  if (error || !s)
    return (
      <Alert tone="err">
        {error ?? 'No existe la solicitud'}.{' '}
        <Link to="/solicitudes" className="underline">
          Volver a solicitudes
        </Link>
      </Alert>
    );

  return (
    <>
      <PageHeader
        title={s.candidatoNombre}
        subtitle={`${s.cargo} · ${s.familia}`}
        actions={
          <Link to={puede(rol, 'verPlanner') ? '/planner' : '/solicitudes'} className="text-[13px] underline">
            {puede(rol, 'verPlanner') ? 'Volver al Planner' : 'Volver a solicitudes'}
          </Link>
        }
      />

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <EstadoChip estado={s.estado} />
        <Chip>{s.etapaPlanner}</Chip>
      </div>

      <div role="tablist" aria-label="Secciones de la solicitud" className="flex flex-wrap gap-1 border-b border-line">
        {PESTANAS.map((p) => (
          <button
            key={p.id}
            type="button"
            role="tab"
            id={`tab-${p.id}`}
            aria-selected={pestana === p.id}
            aria-controls={`panel-${p.id}`}
            onClick={() => setPestana(p.id)}
            className={`-mb-px border-b-2 px-3 py-2 text-[13px] font-medium transition ${
              pestana === p.id ? 'border-ink text-ink' : 'border-transparent text-muted hover:text-ink'
            }`}
          >
            {p.label}
          </button>
        ))}
      </div>

      <div className="mt-4" role="tabpanel" id={`panel-${pestana}`} aria-labelledby={`tab-${pestana}`}>
        {pestana === 'resumen' && (
          <>
            <Accesos solicitud={s} />
            <div className="grid gap-4 lg:grid-cols-[2fr_1fr]">
              <Card>
                <CardTitle title="Datos De La Solicitud" description="Información registrada al crear el caso." />
                <dl className="grid gap-4 sm:grid-cols-2 text-[13px]">
                  <Dato label="Fecha De Solicitud">{s.fechaSolicitud}</Dato>
                  <Dato label="Responsable">{s.responsableNombre ?? 'Sin asignar'}</Dato>
                  <Dato label="Última Actualización">{new Date(s.actualizadoEn).toLocaleString('es-CL')}</Dato>
                  <Dato label="Etapa">{s.etapaPlanner}</Dato>
                </dl>
              </Card>
              <PanelGestion key={s.actualizadoEn} solicitud={s} onCambio={setDatos} />
            </div>
          </>
        )}

        {pestana === 'evaluacion' && <EvaluacionSeccion solicitud={s} onCambio={recargar} />}
        {pestana === 'comunicaciones' && <Comunicaciones mensajes={mensajes ?? []} />}
      </div>
    </>
  );
}

function Accesos({ solicitud: s }: { solicitud: Solicitud }) {
  if (!s.sharepointFolderUrl && !s.joinWebUrl) return null;
  return (
    <div className="mb-4 flex flex-wrap items-center gap-2 text-[13px]">
      {s.sharepointFolderUrl && (
        <a
          href={s.sharepointFolderUrl}
          target="_blank"
          rel="noreferrer"
          title={s.sharepointFolderPath ?? undefined}
          className="inline-flex items-center gap-2 rounded-lg border border-line bg-paper px-3 py-2 font-medium text-ink transition hover:bg-surface"
        >
          <span className="material-symbols-rounded text-[18px] text-muted" aria-hidden>folder</span>
          Abrir carpeta
        </a>
      )}
      {s.joinWebUrl && (
        <>
          <a
            href={s.joinWebUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-2 rounded-lg border border-line bg-paper px-3 py-2 font-medium text-ink transition hover:bg-surface"
          >
            <span className="material-symbols-rounded text-[18px] text-muted" aria-hidden>videocam</span>
            Entrar a Teams
          </a>
          <span className="text-[12px] text-muted">
            {s.fechaEntrevista} {s.horaEntrevista ?? ''} · Transcripción: {s.transcriptStatus}
          </span>
        </>
      )}
    </div>
  );
}

function Comunicaciones({ mensajes }: { mensajes: Mensaje[] }) {
  const [todos, setTodos] = useState(false);
  const errores = mensajes.filter((m) => m.estado === 'error').length;
  const visibles = todos ? mensajes : mensajes.slice(0, 5);

  return (
    <Card>
      <CardTitle title="Comunicaciones" description="Correos encolados para esta solicitud." />
      {errores > 0 && <Alert tone="err">{errores} correo(s) con error de envío.</Alert>}
      {!mensajes.length ? (
        <Empty>Sin mensajes.</Empty>
      ) : (
        <>
          <div className="mt-3 space-y-2 text-[13px]">
            {visibles.map((m) => (
              <div key={m.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-line p-3">
                <span className="min-w-0">{m.asunto}</span>
                <span className="flex items-center gap-2">
                  <span className="text-muted">{m.destinatario}</span>
                  <Chip tone={toneEstado(m.estado)}>{m.estado}</Chip>
                </span>
              </div>
            ))}
          </div>
          {mensajes.length > 5 && (
            <Button sm variant="ghost" className="mt-3" onClick={() => setTodos((v) => !v)}>
              {todos ? 'Ver menos' : `Ver todos (${mensajes.length})`}
            </Button>
          )}
        </>
      )}
    </Card>
  );
}

// Panel lateral para cambiar de etapa, asignar responsable y editar observaciones.
function PanelGestion({ solicitud: s, onCambio }: { solicitud: Solicitud; onCambio: (s: Solicitud) => void }) {
  const { usuario } = useSesion();
  const rol = usuario?.rol ?? 'jefatura';
  const [responsableId, setResponsableId] = useState(s.responsableId ?? '');
  const [observaciones, setObservaciones] = useState(s.observaciones);
  const [error, setError] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);

  const editable = s.estado !== 'Finalizada' && puede(rol, 'editarSolicitud');
  const { datos: responsables } = useCarga(
    () => (editable ? apiUsuarios.listar('evaluador') : Promise.resolve([])),
    [editable],
  );
  const huboCambios = responsableId !== (s.responsableId ?? '') || observaciones !== s.observaciones;
  const paso = ESTADOS_SOLICITUD.indexOf(s.estado);

  // Ejecuta la acción contra la API y guarda la solicitud actualizada.
  async function ejecutar(accion: () => Promise<Solicitud>) {
    setGuardando(true);
    setError(null);
    try {
      onCambio(await accion());
    } catch (e) {
      setError(mensajeError(e));
    } finally {
      setGuardando(false);
    }
  }

  return (
    <Card>
      <CardTitle title="Gestión" description="Avance de la evaluación en tres etapas." />
      <ol className="mb-5 flex flex-col gap-2 text-[13px]">
        {ESTADOS_SOLICITUD.map((e, i) => (
          <li key={e} className={`flex items-center gap-2.5 ${i <= paso ? 'text-ink' : 'text-muted2'}`}>
            <span
              className={`grid h-5 w-5 flex-shrink-0 place-items-center rounded-full border text-[10px] ${
                i <= paso ? 'border-ink bg-ink text-paper' : 'border-line bg-paper'
              }`}
              aria-hidden
            >
              {i < paso ? <span className="material-symbols-rounded text-[12px]">check</span> : i + 1}
            </span>
            <span className={i === paso ? 'font-semibold' : 'font-medium'}>{e}</span>
            {i === paso && <span className="ml-auto text-[11px] font-medium text-muted">Actual</span>}
          </li>
        ))}
      </ol>
      {error && <Alert tone="err">{error}</Alert>}
      {s.estado === 'En proceso' && (
        <p className="text-[13px] text-muted mb-4">Para finalizar la solicitud, guarda su evaluación como Completada.</p>
      )}

      {puede(rol, 'cambiarEstado') && siguientes(s.estado).length > 0 && (
        <div className="flex flex-wrap gap-2 mb-5">
          {siguientes(s.estado).map((estado) => (
            <Button
              key={estado}
              sm
              variant={estado === 'Pendiente' ? 'ghost' : 'solid'}
              disabled={guardando}
              onClick={() => void ejecutar(() => apiSolicitudes.cambiarEstado(s.id, estado))}
            >
              {estado === 'Pendiente' ? 'Volver a Pendiente' : `Marcar ${estado.toLowerCase()}`}
            </Button>
          ))}
        </div>
      )}

      {editable && (
        <div className="flex flex-col gap-3 pt-4 border-t border-line">
          <Field label="Responsable" htmlFor="responsable">
            <Select id="responsable" value={responsableId} onChange={(e) => setResponsableId(e.target.value)}>
              <option value="" disabled={s.estado === 'En proceso'}>Sin asignar</option>
              {s.responsableId && !responsables?.some((u) => u.id === s.responsableId) &&
                <option value={s.responsableId}>{s.responsableNombre ?? 'Responsable actual'}</option>}
              {responsables?.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.nombre}
                </option>
              ))}
            </Select>
            {s.estado === 'En proceso' && <p className="text-xs text-muted">Una solicitud en proceso debe conservar un responsable.</p>}
          </Field>
          <Field label="Observaciones" htmlFor="obs">
            <Textarea id="obs" rows={3} value={observaciones} onChange={(e) => setObservaciones(e.target.value)} />
          </Field>
          <Button
            disabled={!huboCambios || guardando || (s.estado === 'En proceso' && !responsableId)}
            onClick={() => void ejecutar(() => apiSolicitudes.actualizar(s.id, { responsableId: responsableId || null, observaciones: observaciones.trim() }))}
          >
            Guardar Cambios
          </Button>
        </div>
      )}

      {!editable && s.observaciones && (
        <div className="mt-4 border-t border-line pt-4 text-[13px]">
          <Dato label="Observaciones">{s.observaciones}</Dato>
        </div>
      )}
    </Card>
  );
}
