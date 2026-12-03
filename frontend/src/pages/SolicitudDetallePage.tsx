// Detalle de una solicitud: proceso, resumen, evaluación y comunicaciones.
import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ErrorApi, mensajeError } from '../api/cliente';
import { apiNotificaciones } from '../api/notificaciones';
import { apiDocumentos } from '../api/documentos';
import { apiSolicitudes } from '../api/solicitudes';
import { apiUsuarios } from '../api/usuarios';
import { EvaluacionSeccion } from '../components/EvaluacionSeccion';
import {
  Alert,
  AnchorButton,
  Button,
  Card,
  CardTitle,
  Chip,
  Dato,
  Empty,
  EstadoChip,
  Field,
  Input,
  LinkButton,
  PageHeader,
  Select,
  Textarea,
  toneEstado,
} from '../components/ui';
import { puede, useSesion } from '../context/SesionContext';
import { ETAPAS_PLANNER, RESULTADOS_PROCESO } from '../lib/catalogos';
import { enlaceGoogleCalendar } from '../lib/enlaces';
import { fechaCorta } from '../lib/fechas';
import type { ConfirmacionEntrevista, Documento, EstadoSolicitud, EventoAuditoria, Mensaje, ResultadoProceso, Solicitud, TipoDocumento } from '../lib/types';
import { useCarga } from '../lib/useCarga';

type Pestana = 'resumen' | 'evaluacion' | 'historial' | 'comunicaciones';

const PESTANAS: { id: Pestana; label: string }[] = [
  { id: 'resumen', label: 'Resumen' },
  { id: 'evaluacion', label: 'Evaluación' },
  { id: 'historial', label: 'Historial' },
  { id: 'comunicaciones', label: 'Comunicaciones' },
];

// Respuesta del candidato a la invitación de entrevista.
const CONFIRMACIONES: { id: ConfirmacionEntrevista; label: string; tone: 'pendiente' | 'proceso' | 'exito' | 'rechazo' }[] = [
  { id: 'pendiente', label: 'Sin confirmar', tone: 'pendiente' },
  { id: 'confirmada', label: 'Confirmada', tone: 'exito' },
  { id: 'rechazada', label: 'No puede asistir', tone: 'rechazo' },
  { id: 'reagendar', label: 'Pide reagendar', tone: 'proceso' },
];

const RESULTADO_LABEL: Record<ResultadoProceso, string> = {
  Contratado: 'Contratado',
  Rechazado: 'No continúa (rechazo)',
  Desistió: 'El candidato desistió / no se presentó',
  Cerrado: 'Cerrar sin resultado (no avisa)',
};

const ACCION =
  'inline-flex h-9 items-center gap-1.5 rounded-[10px] border border-line bg-paper px-3 text-[12px] font-medium text-ink transition hover:border-ink hover:bg-surface active:scale-[.98]';
const ACCION_PRIMARIA =
  'inline-flex h-9 items-center gap-1.5 rounded-[10px] bg-ink px-3 text-[12px] font-medium text-paper transition hover:bg-[#23211f] active:scale-[.98]';

// Devuelve los estados a los que se puede pasar desde el estado actual.
// Volver a Pendiente solo es seguro antes de mover la etapa; después el
// retroceso se hace desde Planner y queda reservado a administración.
function siguientes(estado: EstadoSolicitud, etapaPlanner: Solicitud['etapaPlanner']): EstadoSolicitud[] {
  if (estado === 'Pendiente') return ['En proceso'];
  if (estado === 'En proceso' && etapaPlanner === 'Evaluación Recibida') return ['Pendiente'];
  return [];
}

type EstadoReunion = 'sin' | 'programada' | 'en_curso' | 'finalizada' | 'vencida' | 'no_realizada';

function ahoraChile(): { fecha: string; hora: string } {
  const fecha = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Santiago' }).format(new Date());
  const hora = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'America/Santiago',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(new Date());
  return { fecha, hora };
}

function sumarHora(fecha: string, hora: string, minutos: number): { fecha: string; hora: string } {
  const [h, m] = hora.split(':').map(Number);
  const total = h * 60 + m + minutos;
  const dia = Math.floor(total / 1440);
  const resto = ((total % 1440) + 1440) % 1440;
  const base = new Date(`${fecha}T00:00:00Z`);
  base.setUTCDate(base.getUTCDate() + dia);
  return {
    fecha: base.toISOString().slice(0, 10),
    hora: `${String(Math.floor(resto / 60)).padStart(2, '0')}:${String(resto % 60).padStart(2, '0')}`,
  };
}

function estadoReunion(s: Solicitud): EstadoReunion {
  if (!s.fechaEntrevista || !s.horaEntrevista) return 'sin';
  // La etapa del proceso no demuestra que la reunión haya ocurrido: solo el
  // fin real que reporta Teams (o el horario ya transcurrido) lo hace.
  if (s.reunionFinEn) return 'finalizada';
  const ahora = ahoraChile();
  // Si el proceso se cerró antes de la fecha, la reunión no se realizó.
  if (s.resultadoProceso && s.fechaEntrevista > ahora.fecha) return 'no_realizada';
  const fin = sumarHora(s.fechaEntrevista, s.horaEntrevista, 60);
  if (ahora.fecha < s.fechaEntrevista) return 'programada';
  if (ahora.fecha === s.fechaEntrevista && ahora.hora < s.horaEntrevista) return 'programada';
  if (ahora.fecha === s.fechaEntrevista && ahora.hora < fin.hora) return 'en_curso';
  return 'vencida';
}

function etiquetaTranscripcion(s: Solicitud, estado: EstadoReunion): string {
  if (s.transcriptStatus === 'disponible') return 'Disponible';
  if (s.transcriptStatus === 'sin_transcripcion') return 'No se generó';
  if (s.transcriptStatus === 'error') return 'Error; revisa la reunión';
  if (estado === 'no_realizada') return 'No aplica; el proceso se cerró antes de la entrevista';
  if (estado === 'programada' || estado === 'en_curso') return 'Se procesará al terminar la reunión';
  return 'Pendiente; suele tardar entre 5 y 15 minutos';
}

// Detalle de una solicitud: proceso, resumen, evaluación y comunicaciones.
export function SolicitudDetallePage() {
  const { id = '' } = useParams();
  const { usuario } = useSesion();
  const rol = usuario?.rol ?? 'jefatura';
  const { datos: s, setDatos, cargando, error, recargar } = useCarga(() => apiSolicitudes.obtener(id), [id]);
  const { datos: mensajes, error: errorMensajes, recargar: recargarMensajes } = useCarga(() => apiNotificaciones.listar({ solicitudId: id }), [id]);
  const { datos: documentos, recargar: recargarDocumentos } = useCarga(() => apiDocumentos.listar(id), [id]);
  const { datos: eventos, error: errorEventos, recargar: recargarEventos } = useCarga(() => apiSolicitudes.eventos(id), [id]);
  const [pestana, setPestana] = useState<Pestana>('resumen');
  const erroresCorreo = (mensajes ?? []).filter((m) => m.estado === 'error').length;
  // El evaluador trabaja con la persona y su evaluación; gestión, cierre y
  // comunicaciones internas quedan para analista/admin.
  const pestanasVisibles = rol === 'evaluador'
    ? PESTANAS.filter((p) => p.id === 'resumen' || p.id === 'evaluacion')
    : PESTANAS;

  // Acción local: el endpoint ya devuelve la solicitud y aprovechamos para
  // refrescar historial y comunicaciones sin desmontar la ficha.
  function aplicarCambio(actualizada: Solicitud) {
    setDatos(actualizada);
    void recargarEventos();
    void recargarMensajes();
  }

  async function recargarTodo() {
    await recargar();
    void recargarEventos();
    void recargarMensajes();
  }

  // Otra persona o el worker de Planner pueden cambiar el estado. La ficha se
  // resincroniza sola sin sacar al usuario de la pestaña actual.
  useEffect(() => {
    const intervalo = setInterval(() => {
      if (document.visibilityState === 'hidden') return;
      void recargar();
      void recargarEventos();
      void recargarMensajes();
    }, 30_000);
    return () => clearInterval(intervalo);
  }, [recargar, recargarEventos, recargarMensajes]);

  // Navegación con flechas entre pestañas, además del clic.
  function moverPestana(dir: 1 | -1) {
    const i = pestanasVisibles.findIndex((p) => p.id === pestana);
    const destino = pestanasVisibles[(i + dir + pestanasVisibles.length) % pestanasVisibles.length];
    setPestana(destino.id);
    document.getElementById(`tab-${destino.id}`)?.focus();
  }

  function alTeclear(e: KeyboardEvent<HTMLDivElement>) {
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      moverPestana(1);
    }
    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      moverPestana(-1);
    }
  }

  if (cargando && !s) return <Empty>Cargando…</Empty>;
  if (error || !s)
    return (
      <Alert tone="err">
        No se pudo abrir la solicitud. Puede que ya no exista o no tengas acceso.{' '}
        <LinkButton to="/solicitudes">Volver a solicitudes</LinkButton>
      </Alert>
    );

  const volverAlPlanner = puede(rol, 'verPlanner');

  return (
    <>
      <PageHeader
        title={s.candidatoNombre}
        subtitle={`${s.cargo} · ${s.familia}`}
        actions={<Acciones solicitud={s} volverAlPlanner={volverAlPlanner} />}
      />

      <div className="mb-4 flex flex-wrap items-center gap-x-3 gap-y-2">
        <EstadoChip estado={s.estado} />
        <span className="text-[12px] text-muted">Solicitud del {fechaCorta(s.fechaSolicitud)}</span>
        <span className="text-[12px] text-muted">Actualizada el {new Date(s.actualizadoEn).toLocaleString('es-CL')}</span>
      </div>

      <Proceso solicitud={s} onCambio={aplicarCambio} refrescar={recargarTodo} />

      <div role="tablist" aria-label="Secciones de la solicitud" className="flex flex-wrap gap-1 border-b border-line" onKeyDown={alTeclear}>
        {pestanasVisibles.map((p) => (
          <button
            key={p.id}
            type="button"
            role="tab"
            id={`tab-${p.id}`}
            aria-selected={pestana === p.id}
            aria-controls={`panel-${p.id}`}
            tabIndex={pestana === p.id ? 0 : -1}
            onClick={() => setPestana(p.id)}
            className={`-mb-px inline-flex items-center gap-1.5 border-b-2 px-3 py-2 text-[13px] font-medium transition ${
              pestana === p.id ? 'border-ink text-ink' : 'border-transparent text-muted hover:text-ink'
            }`}
          >
            {p.label}
            {p.id === 'comunicaciones' && erroresCorreo > 0 && (
              <span
                className="inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-rechazo px-1 text-[10px] font-semibold tabular-nums text-ink"
                aria-label={`${erroresCorreo} correo(s) con error`}
              >
                {erroresCorreo}
              </span>
            )}
          </button>
        ))}
      </div>

      <div key={pestana} className="mt-4 animate-panel-in" role="tabpanel" id={`panel-${pestana}`} aria-labelledby={`tab-${pestana}`}>
        {pestana === 'resumen' && (
          <>
            <EstadoEntrevista solicitud={s} />
            <ChecklistDocumentos
              solicitudId={s.id}
              documentos={documentos ?? []}
              onCambio={async () => {
                await recargarDocumentos();
                await recargarEventos();
              }}
            />
            <PanelGestion key={s.actualizadoEn} solicitud={s} onCambio={aplicarCambio} refrescar={recargarTodo} />
            <CierreProceso solicitud={s} onCambio={aplicarCambio} refrescar={recargarTodo} />
          </>
        )}

        {pestana === 'evaluacion' && <EvaluacionSeccion solicitud={s} onCambio={recargarTodo} />}
        {pestana === 'historial' && (
          <Historial eventos={eventos ?? []} error={errorEventos} recargar={recargarEventos} />
        )}
        {pestana === 'comunicaciones' && (
          <Comunicaciones solicitud={s} mensajes={mensajes ?? []} errores={erroresCorreo} error={errorMensajes} recargar={recargarMensajes} />
        )}
      </div>
    </>
  );
}

function fechaHoraLegible(iso: string | null): string {
  if (!iso) return '—';
  const fecha = new Date(iso);
  return Number.isNaN(fecha.getTime())
    ? iso
    : fecha.toLocaleString('es-CL', { dateStyle: 'short', timeStyle: 'short' });
}

function EstadoEntrevista({ solicitud: s }: { solicitud: Solicitud }) {
  const estado = estadoReunion(s);
  if (estado === 'sin') {
    return (
      <Card className="mb-4">
        <CardTitle title="Entrevista" description="Estado de la reunión y su transcripción." />
        <Empty>Sin entrevista agendada.</Empty>
      </Card>
    );
  }

  const etiqueta = {
    programada: 'Programada',
    en_curso: 'En curso',
    finalizada: 'Finalizada',
    vencida: 'Sin reporte',
    no_realizada: 'No realizada',
    sin: 'Sin entrevista',
  }[estado];
  const tone = estado === 'en_curso' ? 'proceso' : estado === 'finalizada' ? 'exito' : estado === 'vencida' ? 'rechazo' : estado === 'no_realizada' ? 'neutral' : 'pendiente';
  const transcripcion = etiquetaTranscripcion(s, estado);

  return (
    <Card className="mb-4">
      <CardTitle title="Entrevista" description="Reunión de Teams, asistencia y transcripción." />
      <dl className="grid gap-3 text-[13px] sm:grid-cols-2">
        <Dato label="Fecha programada">
          {s.fechaEntrevista ? `${fechaCorta(s.fechaEntrevista)} ${s.horaEntrevista ?? ''}` : '—'}
        </Dato>
        <Dato label="Estado">
          <Chip tone={tone}>{etiqueta}</Chip>
        </Dato>
        {s.reunionInicioEn && <Dato label="Inicio real">{fechaHoraLegible(s.reunionInicioEn)}</Dato>}
        {s.reunionFinEn && <Dato label="Fin real">{fechaHoraLegible(s.reunionFinEn)}</Dato>}
      </dl>
      <div className="mt-3 rounded-lg border border-line bg-surface px-3 py-2.5 text-[12px]">
        <p className="font-medium text-ink">Transcripción: {transcripcion}</p>
        {estado === 'no_realizada' && (
          <p className="mt-1 text-muted">
            El proceso se cerró antes de la fecha de la entrevista; no se realizó.
          </p>
        )}
        {estado === 'vencida' && s.transcriptStatus === 'pendiente' && (
          <p className="mt-1 text-muted">
            La reunión ya pasó, pero todavía no hay reporte de asistencia. Revisa el estado en Teams.
          </p>
        )}
        {s.transcriptStatus === 'disponible' && s.transcriptUrl && (
          <AnchorButton href={s.transcriptUrl} target="_blank" rel="noreferrer" className="mt-2">
            <span className="material-symbols-rounded text-[15px]" aria-hidden>description</span>
            Ver transcripción
          </AnchorButton>
        )}
      </div>
    </Card>
  );
}

// Checklist mínimo del expediente: qué falta antes de cerrar el proceso.
const DOCS: { tipo: TipoDocumento; label: string }[] = [
  { tipo: 'cv', label: 'CV' },
  { tipo: 'entrevista', label: 'Entrevista' },
  { tipo: 'informe', label: 'Informe' },
];

const ACCEPT_DOC: Record<TipoDocumento, string> = {
  cv: '.pdf,.doc,.docx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  entrevista: '.doc,.docx,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  informe: '.xls,.xlsx,application/vnd.ms-excel,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
};

function ChecklistDocumentos({
  solicitudId,
  documentos,
  onCambio,
}: {
  solicitudId: string;
  documentos: Documento[];
  onCambio: () => Promise<void>;
}) {
  const { usuario } = useSesion();
  const [subiendo, setSubiendo] = useState<TipoDocumento | null>(null);
  const [errorSubida, setErrorSubida] = useState<string | null>(null);

  // El evaluador trabaja con la entrevista; CV e informe los administra el
  // equipo de reclutamiento. La API repite esta regla.
  const puedeSubir = (tipo: TipoDocumento): boolean => {
    if (!usuario) return false;
    if (usuario.rol === 'admin' || usuario.rol === 'analista') return true;
    return usuario.rol === 'evaluador' && tipo === 'entrevista';
  };

  async function subir(tipo: TipoDocumento, archivo: File | undefined) {
    if (!archivo) return;
    setSubiendo(tipo);
    setErrorSubida(null);
    try {
      await apiDocumentos.subir(solicitudId, tipo, archivo);
      await onCambio();
    } catch (e) {
      setErrorSubida(mensajeError(e));
    } finally {
      setSubiendo(null);
    }
  }

  return (
    <Card className="mb-4">
      <CardTitle title="Documentos" description="CV, entrevista e informe del proceso." />
      {errorSubida && <Alert tone="err">{errorSubida}</Alert>}
      <ul className="mt-3 divide-y divide-line">
        {DOCS.map(({ tipo, label }) => {
          const doc = documentos.find((d) => d.tipo === tipo);
          const editable = puedeSubir(tipo);
          return (
            <li key={tipo} className="flex flex-wrap items-center gap-x-3 gap-y-2 py-3 text-[13px] first:pt-0 last:pb-0">
              <span className={`material-symbols-rounded text-[19px] ${doc ? 'text-ink' : 'text-muted2'}`} aria-hidden>
                {doc ? 'check_circle' : 'radio_button_unchecked'}
              </span>
              <div className="min-w-0 flex-1">
                <p className="font-medium text-ink">{label}</p>
                <p className="truncate text-[12px] text-muted" title={doc?.nombreOriginal}>
                  {doc ? doc.nombreOriginal : 'Pendiente de cargar'}
                </p>
              </div>
              <div className="flex items-center gap-2">
                {doc && (
                  <Button sm variant="ghost" onClick={() => void apiDocumentos.descargar(doc)}>
                    Ver
                  </Button>
                )}
                {editable && (
                  <label className="inline-flex h-8 cursor-pointer items-center rounded-lg border border-line px-3 text-[12px] font-medium transition hover:bg-surface focus-within:ring-2 focus-within:ring-ink focus-within:ring-offset-2">
                    {subiendo === tipo ? 'Subiendo…' : doc ? 'Reemplazar' : 'Subir'}
                    <input
                      type="file"
                      className="sr-only"
                      accept={ACCEPT_DOC[tipo]}
                      disabled={subiendo !== null}
                      onChange={(e) => {
                        void subir(tipo, e.target.files?.[0]);
                        e.target.value = '';
                      }}
                    />
                  </label>
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </Card>
  );
}

function Acciones({ solicitud: s, volverAlPlanner }: { solicitud: Solicitud; volverAlPlanner: boolean }) {
  const { usuario } = useSesion();
  const reunion = estadoReunion(s);
  const puedeEntrar = Boolean(s.joinWebUrl) && (reunion === 'programada' || reunion === 'en_curso');
  const puedeArchivos = usuario ? puede(usuario.rol, 'verArchivos') : false;
  return (
    <>
      <Link
        to={volverAlPlanner ? '/planner' : '/solicitudes'}
        className="inline-flex h-9 items-center gap-1.5 rounded-[10px] px-2 text-[12px] font-medium text-muted transition hover:text-ink"
      >
        <span className="material-symbols-rounded text-[16px]" aria-hidden>arrow_back</span>
        Volver {volverAlPlanner ? 'al Planner' : 'a solicitudes'}
      </Link>
      {puedeArchivos && <LinkButton to={`/archivos/${s.id}`}>Archivos</LinkButton>}
      {s.sharepointFolderUrl && (
        <a href={s.sharepointFolderUrl} target="_blank" rel="noreferrer" title={s.sharepointFolderPath ?? undefined} className={ACCION}>
          <span className="material-symbols-rounded text-[17px] text-muted" aria-hidden>folder</span>
          Abrir carpeta
        </a>
      )}
      {puedeEntrar && (
        <a href={s.joinWebUrl!} target="_blank" rel="noreferrer" className={ACCION_PRIMARIA}>
          <span className="material-symbols-rounded text-[17px]" aria-hidden>videocam</span>
          Entrar a Teams
        </a>
      )}
    </>
  );
}

// Riel de las cuatro etapas reales del proceso. El estado de la solicitud
// (Pendiente / En proceso / Finalizada) se deriva de la etapa actual.
function Proceso({ solicitud: s, onCambio, refrescar }: { solicitud: Solicitud; onCambio: (s: Solicitud) => void; refrescar?: () => Promise<void> }) {
  const { usuario } = useSesion();
  const rol = usuario?.rol ?? 'jefatura';
  const [error, setError] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);
  const [actualizado, setActualizado] = useState(false);
  const [confirmando, setConfirmando] = useState(false);
  const [confirmacionGuardada, setConfirmacionGuardada] = useState(false);
  const enCurso = useRef(false);
  const confirmandoRef = useRef(false);

  const indicePaso = ETAPAS_PLANNER.indexOf(s.etapaPlanner);
  const paso = indicePaso >= 0 ? indicePaso : 0;
  const opciones = puede(rol, 'cambiarEstado') ? siguientes(s.estado, s.etapaPlanner) : [];
  const puedeConfirmar = puede(rol, 'agendarEntrevista');
  const confirmacion = CONFIRMACIONES.find((c) => c.id === s.confirmacion) ?? CONFIRMACIONES[0];
  const enlaceGoogle = enlaceGoogleCalendar(
    s.organizadorGoogleEventUrl ?? (s.calendarioTipo === 'google' ? s.calendarEventUrl : null),
  );

  async function confirmar(respuesta: ConfirmacionEntrevista) {
    if (confirmandoRef.current) return;
    confirmandoRef.current = true;
    setConfirmando(true);
    setError(null);
    setConfirmacionGuardada(false);
    try {
      onCambio(await apiSolicitudes.marcarConfirmacion(s.id, respuesta));
      setConfirmacionGuardada(true);
    } catch (e) {
      setError(mensajeError(e));
      void refrescar?.();
    } finally {
      confirmandoRef.current = false;
      setConfirmando(false);
    }
  }

  async function cambiar(estado: EstadoSolicitud) {
    // Un doble clic no debe enviar dos transiciones seguidas.
    if (enCurso.current) return;
    enCurso.current = true;
    setGuardando(true);
    setError(null);
    setActualizado(false);
    try {
      onCambio(await apiSolicitudes.cambiarEstado(s.id, estado));
      setActualizado(true);
    } catch (e) {
      setError(mensajeError(e));
      void refrescar?.();
    } finally {
      enCurso.current = false;
      setGuardando(false);
    }
  }

  return (
    <Card className="mb-4">
      <CardTitle
        title="Proceso"
        description="Cuatro etapas, desde la recepción de la solicitud hasta el informe."
        actions={
          opciones.length > 0 ? (
            <div className="flex flex-wrap gap-2">
              {opciones.map((estado) => (
                <Button
                  key={estado}
                  sm
                  variant={estado === 'Pendiente' ? 'ghost' : 'solid'}
                  disabled={guardando}
                  onClick={() => void cambiar(estado)}
                >
                  {estado === 'Pendiente' ? 'Volver a Pendiente' : `Marcar ${estado.toLowerCase()}`}
                </Button>
              ))}
            </div>
          ) : undefined
        }
      />

      <div
        className="mb-4 h-1.5 overflow-hidden rounded-full bg-surface"
        role="progressbar"
        aria-label="Avance del proceso"
        aria-valuemin={1}
        aria-valuemax={ETAPAS_PLANNER.length}
        aria-valuenow={paso + 1}
        aria-valuetext={ETAPAS_PLANNER[paso]}
      >
        <div
          className="h-full rounded-full bg-ink transition-[width] duration-500 ease-out"
          style={{ width: `${((paso + 1) / ETAPAS_PLANNER.length) * 100}%` }}
        />
      </div>

      <ol aria-label="Etapas del proceso" className="grid gap-3 sm:grid-cols-4">
        {ETAPAS_PLANNER.map((etapa, i) => {
          const actual = i === paso && s.estado !== 'Finalizada';
          const hecho = i < paso || (i === paso && s.estado === 'Finalizada');
          return (
            <li key={etapa} aria-current={i === paso ? 'step' : undefined} className="flex items-start gap-2.5 sm:block">
              <span
                className={`relative inline-flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-full border text-[11px] leading-none tabular-nums transition-colors duration-300 ${
                  hecho
                    ? 'border-ink bg-ink text-paper'
                    : actual
                      ? 'border-ink bg-paper text-ink ring-2 ring-ink/15'
                      : 'border-line bg-paper text-muted2'
                }`}
                aria-hidden
              >
                {hecho ? <span className="material-symbols-rounded animate-check text-[14px]">check</span> : i + 1}
                {actual && <span className="absolute inset-0 animate-ping rounded-full border border-ink/25" />}
              </span>
              <div className="min-w-0 sm:mt-2">
                <p className={`text-[12px] font-medium leading-snug ${i <= paso ? 'text-ink' : 'text-muted2'}`}>{etapa}</p>
              </div>
            </li>
          );
        })}
      </ol>

      {indicePaso < 0 && (
        <p className="mt-2 text-[11px] leading-relaxed text-danger">
          La etapa guardada no es reconocida; se muestra como Evaluación Recibida.
        </p>
      )}

      {s.fechaEntrevista && (
        <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-2 border-t border-line pt-3">
          <span className="text-[12px] text-muted">Confirmación del candidato</span>
          <Chip tone={confirmacion.tone}>{confirmacion.label}</Chip>
          {enlaceGoogle && (
            <AnchorButton href={enlaceGoogle} target="_blank" rel="noopener noreferrer">
              Ver en Google Calendar
            </AnchorButton>
          )}
          {puedeConfirmar && s.estado !== 'Finalizada' && (
            <div className="flex flex-wrap gap-1.5 sm:ml-auto">
              {CONFIRMACIONES.filter((c) => c.id !== s.confirmacion).map((c) => (
                <Button key={c.id} sm variant="ghost" disabled={confirmando} onClick={() => void confirmar(c.id)}>
                  {c.label}
                </Button>
              ))}
            </div>
          )}
        </div>
      )}
      {confirmacionGuardada && (
        <p role="status" className="mt-2 inline-flex items-center gap-1.5 text-[12px] text-muted">
          <span className="material-symbols-rounded text-[15px]" aria-hidden>check_circle</span>
          Confirmación registrada.
        </p>
      )}

      <div aria-live="polite" className="sr-only">
        {s.estado} · {s.etapaPlanner}
      </div>
      {actualizado && (
        <p role="status" className="mt-3 inline-flex items-center gap-1.5 text-[12px] text-muted">
          <span className="material-symbols-rounded text-[15px]" aria-hidden>check_circle</span>
          Estado actualizado.
        </p>
      )}
      {error && (
        <div key={error} className="mt-3 animate-shake">
          <Alert tone="err">{error}</Alert>
        </div>
      )}
    </Card>
  );
}

const ETIQUETAS_EVENTO: Record<string, string> = {
  solicitud_creada: 'Solicitud creada',
  solicitud_actualizada: 'Datos de la solicitud actualizados',
  responsable_asignado: 'Responsable asignado',
  estado_cambiado: 'Estado cambiado',
  planner_movido: 'Etapa del Planner actualizada',
  entrevista_agendada: 'Entrevista agendada',
  entrevista_reagendada: 'Entrevista reagendada',
  entrevista_cancelada: 'Entrevista cancelada',
  confirmacion_actualizada: 'Confirmación de entrevista actualizada',
  informacion_solicitada: 'Antecedentes solicitados',
};

// Resume solo datos conocidos del evento; nunca vuelca el JSON completo.
function detalleEvento(evento: EventoAuditoria): string | null {
  const datos = evento.datos;
  const texto = (valor: unknown) => (typeof valor === 'string' && valor ? valor : null);
  switch (evento.accion) {
    case 'estado_cambiado':
      return texto(datos.estado) ? `Nuevo estado: ${texto(datos.estado)}` : null;
    case 'planner_movido':
      return texto(datos.etapa) ? `Etapa: ${texto(datos.etapa)}` : null;
    case 'responsable_asignado':
      return texto(datos.responsableNombre) ? `Responsable: ${texto(datos.responsableNombre)}` : null;
    case 'entrevista_agendada':
    case 'entrevista_reagendada':
    case 'entrevista_cancelada': {
      const fecha = [texto(datos.fecha), texto(datos.hora)].filter(Boolean).join(' · ');
      return fecha || null;
    }
    case 'confirmacion_actualizada':
      return texto(datos.confirmacion) ? `Confirmación: ${texto(datos.confirmacion)}` : null;
    case 'informacion_solicitada':
      return Array.isArray(datos.documentos) && datos.documentos.length
        ? `Documentos: ${datos.documentos.join(', ')}`
        : null;
    case 'solicitud_creada':
      return texto(datos.cargo) ? `Cargo: ${texto(datos.cargo)}` : null;
    default:
      return null;
  }
}

function Historial({
  eventos,
  error,
  recargar,
}: {
  eventos: EventoAuditoria[];
  error: string | null;
  recargar: () => Promise<void>;
}) {
  return (
    <Card>
      <CardTitle
        title="Historial"
        description="Cambios registrados en esta solicitud, del más reciente al más antiguo."
        actions={
          <Button sm variant="ghost" onClick={() => void recargar()}>
            <span className="material-symbols-rounded text-[15px]" aria-hidden>refresh</span>
            Actualizar
          </Button>
        }
      />
      {error && (
        <Alert tone="err">
          {error}{' '}
          <Button sm variant="ghost" onClick={() => void recargar()}>Reintentar</Button>
        </Alert>
      )}
      {error ? null : !eventos.length ? (
        <Empty>Sin cambios registrados.</Empty>
      ) : (
        <ol className="mt-3 space-y-3 text-[13px]">
          {eventos.map((evento) => {
            const detalle = detalleEvento(evento);
            return (
              <li key={evento.id} className="border-b border-line pb-3 last:border-0 last:pb-0">
                <p className="font-medium">{ETIQUETAS_EVENTO[evento.accion] ?? evento.accion}</p>
                <p className="mt-0.5 text-[12px] text-muted">
                  {evento.actorNombre ?? (evento.actorRol ? `Rol: ${evento.actorRol}` : 'Sistema')} ·{' '}
                  {new Date(evento.creadoEn).toLocaleString('es-CL')}
                </p>
                {detalle && <p className="mt-1 text-[12px]">{detalle}</p>}
              </li>
            );
          })}
        </ol>
      )}
    </Card>
  );
}

// Traduce el error técnico de la cola a una causa accionable.
function explicarError(error: string | null): string {
  if (!error) return 'El envío falló sin detalle registrado.';
  if (/fetch failed|ECONN|ENOTFOUND|ETIMEDOUT|EAI_AGAIN|timeout|network|socket/i.test(error)) {
    return 'No se pudo conectar con Brevo. Revisa la red del servidor.';
  }
  if (/Brevo 401|Brevo 403/.test(error)) return 'Brevo rechazó las credenciales o el remitente.';
  if (/Brevo 402/.test(error)) return 'La cuenta de Brevo no tiene créditos disponibles.';
  if (/Brevo 408/.test(error)) return 'Brevo no respondió a tiempo. Reintenta en unos minutos.';
  if (/Brevo 429/.test(error)) return 'Brevo limitó los envíos. Reintenta más tarde.';
  if (/Brevo 4\d\d/.test(error)) return 'Brevo rechazó el envío. Revisa el destinatario.';
  if (/Brevo 5\d\d/.test(error)) return 'Brevo no está disponible. Reintenta en unos minutos.';
  return error;
}

function Comunicaciones({ solicitud, mensajes, errores, error, recargar }: { solicitud: Solicitud; mensajes: Mensaje[]; errores: number; error: string | null; recargar: () => Promise<void> }) {
  const { usuario } = useSesion();
  const puedeReenviar = puede(usuario?.rol ?? 'jefatura', 'editarSolicitud');
  const [todos, setTodos] = useState(false);
  const [reintentando, setReintentando] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [errorAccion, setErrorAccion] = useState<string | null>(null);
  const [asunto, setAsunto] = useState('');
  const [texto, setTexto] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [avisoEnvio, setAvisoEnvio] = useState<string | null>(null);
  const [errorEnvio, setErrorEnvio] = useState<string | null>(null);

  // Los errores primero; dentro de cada grupo, lo más reciente arriba.
  const ordenados = [...mensajes].sort((a, b) =>
    Number(b.estado === 'error') - Number(a.estado === 'error') || b.creadoEn.localeCompare(a.creadoEn),
  );
  const visibles = todos ? ordenados : ordenados.slice(0, 5);
  const conError = ordenados.filter((m) => m.estado === 'error');

  async function reenviar(id: string) {
    setReintentando(id);
    setErrorAccion(null);
    setAviso(null);
    try {
      await apiNotificaciones.reenviar(id);
      setAviso('Envío encolado. Se procesará en los próximos segundos.');
      await recargar();
    } catch (e) {
      setErrorAccion(mensajeError(e));
    } finally {
      setReintentando(null);
    }
  }

  async function reenviarTodos() {
    if (!window.confirm(`Se reintentarán ${conError.length} correo(s). Verifica que los destinatarios sean reales.`)) return;
    setReintentando('todos');
    setErrorAccion(null);
    setAviso(null);
    let fallidos = 0;
    for (const m of conError) {
      try {
        await apiNotificaciones.reenviar(m.id);
      } catch {
        fallidos += 1;
      }
    }
    await recargar();
    setAviso(
      fallidos
        ? `${fallidos} correo(s) no se pudieron reencolar.`
        : `${conError.length} correo(s) en cola.`,
    );
    setReintentando(null);
  }

  async function enviarMensaje() {
    setEnviando(true);
    setErrorEnvio(null);
    setAvisoEnvio(null);
    try {
      await apiSolicitudes.contactar(solicitud.id, { asunto: asunto.trim(), mensaje: texto.trim() });
      setAsunto('');
      setTexto('');
      setAvisoEnvio('Mensaje encolado para el postulante.');
      await recargar();
    } catch (e) {
      setErrorEnvio(mensajeError(e));
    } finally {
      setEnviando(false);
    }
  }

  return (
    <Card>
      <CardTitle
        title="Comunicaciones"
        description="Correos encolados para esta solicitud."
        actions={
          <Button sm variant="ghost" onClick={() => void recargar()}>
            <span className="material-symbols-rounded text-[15px]" aria-hidden>refresh</span>
            Actualizar
          </Button>
        }
      />

      {error && (
        <Alert tone="err">
          {error}{' '}
          <Button sm variant="ghost" onClick={() => void recargar()}>Reintentar</Button>
        </Alert>
      )}

      {errores > 0 && (
        <Alert tone="err">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span>
              <b className="font-semibold">{errores} correo(s) con error de envío.</b>{' '}
              Revisa el detalle antes de reenviar.
            </span>
            {puedeReenviar && (
              <Button sm disabled={reintentando !== null} onClick={() => void reenviarTodos()}>
                {reintentando === 'todos' && (
                  <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-paper/40 border-t-paper" aria-hidden />
                )}
                {reintentando === 'todos' ? 'Reintentando…' : `Reintentar los ${errores}`}
              </Button>
            )}
          </div>
        </Alert>
      )}

      {errorAccion && <Alert tone="err">{errorAccion}</Alert>}
      {aviso && (
        <p role="status" className="mb-3 inline-flex items-center gap-1.5 text-[12px] text-muted">
          <span className="material-symbols-rounded text-[15px]" aria-hidden>check_circle</span>
          {aviso}
        </p>
      )}

      {puedeReenviar && (
        <div className="mb-4 rounded-lg border border-line bg-surface/50 p-3">
          <p className="mb-2 text-[12px] font-medium text-ink">Enviar un mensaje al postulante</p>
          <div className="grid gap-2 sm:grid-cols-[1fr_auto]">
            <Field label="Asunto" htmlFor="mensaje-asunto">
              <Input
                id="mensaje-asunto"
                value={asunto}
                maxLength={120}
                placeholder="Disponibilidad para entrevista"
                onChange={(e) => setAsunto(e.target.value)}
              />
            </Field>
            <div className="flex items-end">
              <Button
                sm
                disabled={enviando || asunto.trim().length < 3 || texto.trim().length < 10}
                onClick={() => void enviarMensaje()}
              >
                {enviando ? 'Enviando…' : 'Enviar correo'}
              </Button>
            </div>
          </div>
          <Field label="Mensaje" htmlFor="mensaje-texto" className="mt-2">
            <Textarea
              id="mensaje-texto"
              rows={3}
              maxLength={2000}
              value={texto}
              placeholder="Escribe el mensaje que recibirá el postulante."
              onChange={(e) => setTexto(e.target.value)}
            />
          </Field>
          {avisoEnvio && <p role="status" className="mt-2 text-[12px] text-muted">{avisoEnvio}</p>}
          {errorEnvio && <p role="alert" className="mt-2 text-[12px] text-red-700">{errorEnvio}</p>}
        </div>
      )}

      {error ? null : !mensajes.length ? (
        <Empty>Sin mensajes.</Empty>
      ) : (
        <>
          <div className="mt-3 space-y-2 text-[13px]">
            {visibles.map((m) => (
              <div key={m.id} className="rounded-lg border border-line p-3">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-medium">{m.asunto}</p>
                    <p className="mt-0.5 text-[12px] text-muted">
                      {m.destinatario} · {new Date(m.creadoEn).toLocaleString('es-CL')}
                    </p>
                  </div>
                  <Chip tone={toneEstado(m.estado)}>{m.estado}</Chip>
                </div>

                {m.estado === 'error' && (
                  <div className="mt-2 rounded-md border-l-2 border-l-danger bg-danger-bg px-3 py-2 text-[12px] text-danger">
                    <p>{explicarError(m.ultimoError)}</p>
                    <p className="mt-0.5 text-[11px] opacity-80">Intentos: {m.intentos}/5</p>
                    {m.ultimoError && (
                      <details className="mt-1">
                        <summary className="cursor-pointer text-[11px]">Detalle técnico</summary>
                        <code className="mt-1 block break-all text-[11px]">{m.ultimoError}</code>
                      </details>
                    )}
                    {puedeReenviar && (
                      <Button
                        sm
                        variant="ghost"
                        className="mt-2"
                        aria-label={`Reintentar envío a ${m.destinatario}`}
                        disabled={reintentando !== null}
                        onClick={() => void reenviar(m.id)}
                      >
                        {reintentando === m.id && (
                          <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-ink/30 border-t-ink" aria-hidden />
                        )}
                        {reintentando === m.id ? 'Reintentando…' : 'Reintentar'}
                      </Button>
                    )}
                  </div>
                )}

                {m.estado === 'pendiente' && <p className="mt-1 text-[11px] text-muted">En cola.</p>}
                {m.estado === 'procesando' && <p className="mt-1 text-[11px] text-muted">Procesando envío.</p>}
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

// Panel lateral para asignar responsable y editar observaciones.
function PanelGestion({ solicitud: s, onCambio, refrescar }: { solicitud: Solicitud; onCambio: (s: Solicitud) => void; refrescar?: () => Promise<void> }) {
  const { usuario } = useSesion();
  const rol = usuario?.rol ?? 'jefatura';
  const [responsableId, setResponsableId] = useState(s.responsableId ?? '');
  const [observaciones, setObservaciones] = useState(s.observaciones);
  const [error, setError] = useState<string | null>(null);
  const [guardado, setGuardado] = useState(false);
  const [guardando, setGuardando] = useState(false);

  const editable = s.estado !== 'Finalizada' && puede(rol, 'editarSolicitud');
  const { datos: responsables } = useCarga(
    () => (editable ? apiUsuarios.listar('evaluador') : Promise.resolve([])),
    [editable],
  );
  const huboCambios = responsableId !== (s.responsableId ?? '') || observaciones !== s.observaciones;

  // Ejecuta la acción contra la API y guarda la solicitud actualizada.
  async function guardar() {
    setGuardando(true);
    setError(null);
    setGuardado(false);
    try {
      onCambio(
        await apiSolicitudes.actualizar(s.id, {
          responsableId: responsableId || null,
          observaciones: observaciones.trim(),
        }),
      );
      setGuardado(true);
    } catch (e) {
      setError(mensajeError(e));
      void refrescar?.();
    } finally {
      setGuardando(false);
    }
  }

  return (
    <Card>
      <CardTitle title="Gestión" description="Responsable y observaciones del caso." />
      {error && (
        <div key={error} className="animate-shake">
          <Alert tone="err">{error}</Alert>
        </div>
      )}

      {editable ? (
        <div className="flex flex-col gap-3">
          <Field label="Responsable" htmlFor="responsable">
            <Select
              id="responsable"
              value={responsableId}
              onChange={(e) => {
                setResponsableId(e.target.value);
                setGuardado(false);
              }}
            >
              <option value="" disabled={s.estado === 'En proceso'}>Sin asignar</option>
              {s.responsableId && !responsables?.some((u) => u.id === s.responsableId) && (
                <option value={s.responsableId}>{s.responsableNombre ?? 'Responsable actual'}</option>
              )}
              {responsables?.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.nombre}
                </option>
              ))}
            </Select>
            {s.estado === 'En proceso' && (
              <p className="text-xs text-muted">Una solicitud en proceso debe conservar un responsable.</p>
            )}
          </Field>
          <Field label="Observaciones" htmlFor="obs">
            <Textarea
              id="obs"
              rows={4}
              value={observaciones}
              onChange={(e) => {
                setObservaciones(e.target.value);
                setGuardado(false);
              }}
            />
          </Field>
          <div className="flex flex-wrap items-center gap-3">
            <Button disabled={!huboCambios || guardando || (s.estado === 'En proceso' && !responsableId)} onClick={() => void guardar()}>
              {guardando && <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-paper/40 border-t-paper" aria-hidden />}
              {guardando ? 'Guardando…' : 'Guardar cambios'}
            </Button>
            {guardado && (
              <span role="status" className="inline-flex items-center gap-1.5 text-[12px] text-muted">
                <span className="material-symbols-rounded text-[15px]" aria-hidden>check_circle</span>
                Cambios guardados.
              </span>
            )}
          </div>
        </div>
      ) : (
        <dl className="grid gap-4 text-[13px]">
          <Dato label="Responsable">{s.responsableNombre ?? 'Sin asignar'}</Dato>
          <Dato label="Observaciones">{s.observaciones || 'Sin observaciones.'}</Dato>
        </dl>
      )}
    </Card>
  );
}

// Cierre formal del proceso: distingue contratado, rechazado, desistió o cerrado.
function CierreProceso({ solicitud: s, onCambio, refrescar }: { solicitud: Solicitud; onCambio: (s: Solicitud) => void; refrescar?: () => Promise<void> }) {
  const { usuario } = useSesion();
  const rol = usuario?.rol ?? 'jefatura';
  const permitido = puede(rol, 'editarSolicitud');
  const [resultado, setResultado] = useState<ResultadoProceso | ''>(s.resultadoProceso ?? '');
  const [motivo, setMotivo] = useState(s.motivoCierre ?? '');
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState('');
  const [errorResultado, setErrorResultado] = useState('');
  const [errorMotivo, setErrorMotivo] = useState('');

  if (s.resultadoProceso) {
    return (
      <Card className="mt-4">
        <CardTitle title="Cierre del proceso" description="Resultado final registrado." />
        <dl className="grid gap-4 text-[13px] sm:grid-cols-2">
          <Dato label="Resultado">{RESULTADO_LABEL[s.resultadoProceso] ?? s.resultadoProceso}</Dato>
          <Dato label="Fecha">{s.cerradaEn ? new Date(s.cerradaEn).toLocaleString('es-CL') : '—'}</Dato>
          <Dato label="Motivo" className="sm:col-span-2">{s.motivoCierre || 'Sin motivo registrado.'}</Dato>
        </dl>
      </Card>
    );
  }

  if (!permitido) return null;

  async function cerrar() {
    setError('');
    setErrorResultado('');
    setErrorMotivo('');
    if (!resultado) {
      setErrorResultado('Selecciona un resultado.');
      return;
    }
    if (resultado !== 'Contratado' && motivo.trim().length < 5) {
      setErrorMotivo('Explica el motivo del cierre (mínimo 5 caracteres).');
      return;
    }
    setGuardando(true);
    try {
      onCambio(await apiSolicitudes.cerrar(s.id, resultado, motivo.trim()));
    } catch (e) {
      if (e instanceof ErrorApi) {
        setErrorResultado(e.campos.resultado ?? '');
        setErrorMotivo(e.campos.motivo ?? '');
        setError(e.campos.resultado || e.campos.motivo ? '' : e.message);
      } else {
        setError(mensajeError(e));
      }
      void refrescar?.();
    } finally {
      setGuardando(false);
    }
  }

  return (
    <Card className="mt-4">
      <details>
        <summary className="cursor-pointer text-[15px] font-semibold text-ink">Cerrar proceso</summary>
        <p className="mt-1 text-[12px] text-muted">
          Registra el resultado final. El candidato recibirá el resultado por correo.
        </p>
        <div className="mt-4">
          {error && (
            <div key={error} className="animate-shake">
              <Alert tone="err">{error}</Alert>
            </div>
          )}
          <div className="grid gap-4 md:grid-cols-2">
            <Field label="Resultado" htmlFor="resultado-proceso" required error={errorResultado}>
              <Select
                id="resultado-proceso"
                value={resultado}
                onChange={(e) => {
                  setResultado(e.target.value as ResultadoProceso | '');
                  setErrorResultado('');
                }}
              >
                <option value="">Selecciona…</option>
                {RESULTADOS_PROCESO.map((r) => (
                  <option key={r} value={r}>{RESULTADO_LABEL[r]}</option>
                ))}
              </Select>
            </Field>
            <Field
              label="Motivo"
              htmlFor="motivo-cierre"
              required={resultado !== 'Contratado'}
              error={errorMotivo}
              className="md:col-span-2"
            >
              <Textarea
                id="motivo-cierre"
                rows={3}
                value={motivo}
                onChange={(e) => {
                  setMotivo(e.target.value);
                  setErrorMotivo('');
                }}
              />
            </Field>
          </div>
          <p className="mt-1 text-[11px] leading-relaxed text-muted">
            Contratado y No continúa requieren una evaluación completada. Si el candidato desistió o no se presentó, usa esa opción: no requiere evaluación y también le avisa.
          </p>
          <div className="mt-3 flex justify-end">
            <Button disabled={guardando} onClick={() => void cerrar()}>
              {guardando ? 'Cerrando…' : 'Cerrar proceso'}
            </Button>
          </div>
        </div>
      </details>
    </Card>
  );
}
