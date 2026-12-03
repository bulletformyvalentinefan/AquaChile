// Planner: tablero único con tres etapas del proceso. Las tarjetas y columnas
// vienen de Microsoft Planner; el detalle se abre en un panel lateral.
import { useEffect, useState, type DragEvent } from 'react';
import { mensajeError } from '../api/cliente';
import { apiDocumentos } from '../api/documentos';
import {
  cargarGoogleCalendar,
  crearEventoGoogle,
  idEventoGoogle,
  leerConexionGoogle,
  solicitarTokenGoogle,
  type ConexionGoogle,
} from '../api/googleCalendar';
import { apiM365 } from '../api/m365';
import { apiSolicitudes } from '../api/solicitudes';
import { apiUsuarios } from '../api/usuarios';
import { AgendaTeamsM365 } from '../components/m365/PanelesM365';
import { Modal } from '../components/Modal';
import { Alert, AnchorButton, Button, Chip, Dato, Empty, Input, LinkButton, PageHeader, Select } from '../components/ui';
import { puede, useSesion } from '../context/SesionContext';
import { normalizarBusqueda } from '../lib/busqueda';
import { enlaceGoogleCalendar } from '../lib/enlaces';
import { puedeEntrarReunion } from '../lib/reuniones';
import type { Documento, EtapaPlanner, TareaTableroM365 } from '../lib/types';
import { useCarga } from '../lib/useCarga';

const COLUMNAS: EtapaPlanner[] = ['Evaluación Recibida', 'Entrevista Agendada', 'Entrevista Realizada'];

const TRANSCRIPCION: Record<string, string> = {
  pendiente: 'Sin transcripción',
  procesando: 'Procesando…',
  disponible: 'Transcripción lista',
  error: 'Error de transcripción',
};

// El worker crea la reunión de Teams en segundo plano; esperamos el enlace
// antes de guardar el evento de Google para no dejar datos incompletos.
async function esperarJoinWebUrl(solicitudId: string): Promise<string | null> {
  for (let intento = 0; intento < 6; intento += 1) {
    await new Promise((resolve) => setTimeout(resolve, 2000));
    try {
      const solicitud = await apiSolicitudes.obtener(solicitudId);
      if (solicitud.joinWebUrl) return solicitud.joinWebUrl;
    } catch {
      // El worker sigue trabajando; se reintenta en el próximo ciclo.
    }
  }
  return null;
}

export function PlannerPage() {
  const { usuario } = useSesion();
  const rol = usuario?.rol ?? 'jefatura';
  const puedeAsignar = puede(rol, 'editarSolicitud');
  const puedeAgendar = puede(rol, 'agendarEntrevista');
  const puedeMover = puede(rol, 'moverPlanner');
  const { datos, setDatos, cargando, error, recargar } = useCarga(() => apiM365.tablero(), []);
  const [q, setQ] = useState('');
  const [familia, setFamilia] = useState('');
  const [limites, setLimites] = useState<Record<string, number>>({});
  const [dragId, setDragId] = useState<string | null>(null);
  const [detalle, setDetalle] = useState<TareaTableroM365 | null>(null);
  const [entrevista, setEntrevista] = useState<{ tarea: TareaTableroM365; etapa: EtapaPlanner } | null>(null);
  const [asignar, setAsignar] = useState<{ tarea: TareaTableroM365; etapa: EtapaPlanner } | null>(null);
  const [fecha, setFecha] = useState('');
  const [hora, setHora] = useState('10:00');
  const [responsableId, setResponsableId] = useState('');
  const [guardando, setGuardando] = useState(false);
  const [errorAccion, setErrorAccion] = useState('');
  const [conexionGoogle, setConexionGoogle] = useState<ConexionGoogle | null>(null);
  const [agregarGoogle, setAgregarGoogle] = useState(false);
  const [agregandoGoogle, setAgregandoGoogle] = useState(false);
  const [avisoGoogle, setAvisoGoogle] = useState<string | null>(null);
  const [enlaceGoogle, setEnlaceGoogle] = useState<string | null>(null);
  const { datos: evaluadores } = useCarga(
    () => (puedeAsignar ? apiUsuarios.listar('evaluador') : Promise.resolve([])),
    [puedeAsignar],
  );

  useEffect(() => {
    if (!usuario) return;
    setConexionGoogle(leerConexionGoogle(usuario.id));
  }, [usuario?.id]);

  useEffect(() => {
    if (!entrevista || !usuario) return;
    const conexion = leerConexionGoogle(usuario.id);
    setConexionGoogle(conexion);
    setAgregarGoogle(Boolean(conexion));
    setAvisoGoogle(null);
    setEnlaceGoogle(null);
  }, [entrevista?.tarea.solicitudId, usuario?.id]);

  useEffect(() => {
    if (!conexionGoogle) return;
    void cargarGoogleCalendar().catch(() => {});
  }, [conexionGoogle]);

  const tareas = datos?.tareas ?? [];
  const busqueda = normalizarBusqueda(q.trim());
  const visibles = tareas.filter((t) =>
    (!busqueda || normalizarBusqueda(`${t.candidatoNombre} ${t.cargo}`).includes(busqueda)) &&
    (!familia || t.familia === familia),
  );
  const familias = [...new Set(tareas.map((t) => t.familia))].sort();

  function soltar(etapa: string, id?: string) {
    if (!puedeMover) return;
    const tareaId = id ?? dragId;
    setDragId(null);
    const tarea = tareas.find((t) => t.id === tareaId);
    if (!tarea || tarea.bucketNombre === etapa) return;
    if (!COLUMNAS.includes(etapa as EtapaPlanner)) {
      setErrorAccion('Solo se puede mover entre las tres etapas del proceso.');
      return;
    }
    const destino = etapa as EtapaPlanner;
    if (!tarea.responsableId) {
      if (!puedeAsignar) {
        setErrorAccion('Solo un analista puede asignar un responsable.');
        return;
      }
      setAsignar({ tarea, etapa: destino });
      return;
    }
    if (destino === 'Entrevista Agendada') {
      if (!puedeAgendar) {
        setErrorAccion('Solo analistas y evaluadores asignados pueden agendar la entrevista.');
        return;
      }
      setEntrevista({ tarea, etapa: destino });
      setFecha(tarea.fechaEntrevista ?? new Date().toISOString().slice(0, 10));
      setHora(tarea.horaEntrevista ?? '10:00');
      return;
    }
    void moverTarea(tarea, destino);
  }

  async function moverTarea(tarea: TareaTableroM365, etapa: EtapaPlanner) {
    setGuardando(true);
    setErrorAccion('');
    try {
      await apiSolicitudes.moverPlanner(tarea.solicitudId, etapa, tarea.fechaEntrevista ?? undefined);
      await recargar();
    } catch (e) {
      setErrorAccion(mensajeError(e));
    } finally {
      setGuardando(false);
    }
  }

  async function asignarYMover() {
    if (!asignar || !responsableId) return;
    setGuardando(true);
    setErrorAccion('');
    try {
      await apiSolicitudes.actualizar(asignar.tarea.solicitudId, { responsableId });
      setAsignar(null);
      if (asignar.etapa === 'Entrevista Agendada') {
        setEntrevista({ tarea: asignar.tarea, etapa: asignar.etapa });
        setFecha(new Date().toISOString().slice(0, 10));
        setHora('10:00');
      } else {
        await moverTarea(asignar.tarea, asignar.etapa);
      }
    } catch (e) {
      setErrorAccion(mensajeError(e));
    } finally {
      setGuardando(false);
    }
  }

  async function agendar() {
    if (!entrevista || !fecha) return;
    const tarea = entrevista.tarea;
    setGuardando(true);
    setErrorAccion('');
    setAvisoGoogle(null);
    setEnlaceGoogle(null);
    // El token se pide antes del primer await para que el navegador permita el popup.
    let tokenGoogle: Promise<string> | null = null;
    if (agregarGoogle && conexionGoogle) {
      tokenGoogle = solicitarTokenGoogle();
      tokenGoogle.catch(() => {});
      setAgregandoGoogle(true);
    }
    try {
      const res = await apiM365.agendar(tarea.solicitudId, fecha, hora);
      const bucketId = datos?.buckets.find((b) => b.nombre === 'Entrevista Agendada')?.id ?? 'Entrevista Agendada';
      setDatos((d) => d ? {
        ...d,
        tareas: d.tareas.map((t) => t.solicitudId === tarea.solicitudId
          ? { ...t, bucketId, bucketNombre: 'Entrevista Agendada', etapaPlanner: 'Entrevista Agendada', fechaEntrevista: fecha, horaEntrevista: hora, joinWebUrl: res.joinWebUrl }
          : t),
      } : d);
      setEntrevista(null);
      setDetalle(null);

      if (tokenGoogle) {
        try {
          const token = await tokenGoogle;
          const joinWebUrl = res.joinWebUrl ?? await esperarJoinWebUrl(tarea.solicitudId);
          const enlace = await crearEventoGoogle({
            id: tarea.solicitudId,
            fecha,
            hora,
            resumen: `Entrevista AquaChile · ${tarea.cargo}`,
            descripcion: `Entrevista con ${tarea.candidatoNombre} para el cargo ${tarea.cargo}.${joinWebUrl ? `\nEnlace de Teams: ${joinWebUrl}` : ''}`,
            ubicacion: joinWebUrl ?? undefined,
          }, token);
          await apiSolicitudes.actualizar(tarea.solicitudId, {
            organizadorGoogleEventUrl: enlace,
            organizadorGoogleEventId: idEventoGoogle(tarea.solicitudId),
          });
          setEnlaceGoogle(enlace);
          setAvisoGoogle(joinWebUrl
            ? 'La reunión también quedó en tu Google Calendar.'
            : 'La reunión quedó en tu Google Calendar; el enlace de Teams se está preparando.');
        } catch (e) {
          setAvisoGoogle(`La reunión de Teams se creó, pero no se pudo añadir a Google Calendar: ${mensajeError(e)}`);
        } finally {
          setAgregandoGoogle(false);
        }
      }
    } catch (e) {
      setErrorAccion(mensajeError(e));
      setAgregandoGoogle(false);
    } finally {
      setGuardando(false);
    }
  }

  return (
    <>
      <PageHeader title="Planner" subtitle="Entrevistas y avances del proceso." />
      {(error || errorAccion) && <Alert tone="err">{error ?? errorAccion}</Alert>}
      {agregandoGoogle && <Alert>Guardando la reunión en tu Google Calendar…</Alert>}
      {avisoGoogle && (
        <Alert tone={enlaceGoogle ? 'info' : 'err'}>
          <span>{avisoGoogle}</span>
          {enlaceGoogle && (
            <AnchorButton href={enlaceGoogle} target="_blank" rel="noopener noreferrer" className="ml-2">
              Ver en Google Calendar
            </AnchorButton>
          )}
        </Alert>
      )}
      <AgendaTeamsM365 />

      <div className="mb-4 flex flex-wrap gap-2">
        <Input aria-label="Buscar" value={q} onChange={(e) => { setQ(e.target.value); setLimites({}); }} placeholder="Buscar candidato o cargo" className="!h-9 !w-auto" />
        <Select aria-label="Filtrar por familia" value={familia} onChange={(e) => { setFamilia(e.target.value); setLimites({}); }} className="!h-9 !w-auto">
          <option value="">Todas las familias</option>
          {familias.map((f) => <option key={f}>{f}</option>)}
        </Select>
      </div>

      {cargando ? <Empty>Cargando Planner…</Empty> : !datos ? <Empty>Configura Microsoft 365 para ver el tablero.</Empty> : (
        <div className="grid items-start gap-4 lg:grid-cols-3">
          {COLUMNAS.map((nombre) => {
            const items = visibles.filter((t) => t.bucketNombre === nombre);
            const limite = limites[nombre] ?? 10;
            const mostradas = items.slice(0, limite);
            return (
              <section
                key={nombre}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  soltar(nombre, e.dataTransfer?.getData('text/plain') || undefined);
                }}
                className="min-h-[180px] rounded-xl px-2 py-2"
              >
                <div className="mb-2 flex items-center gap-2 text-[13px] font-semibold">
                  {nombre}
                  <span className="rounded-full border border-line bg-surface px-2 py-0.5 text-[11px] tabular-nums">{items.length}</span>
                </div>
                <div className="max-h-[calc(100vh-330px)] space-y-2 overflow-y-auto pr-1">
                  {items.length === 0 && <Empty>Sin tarjetas</Empty>}
                  {mostradas.map((t) => (
                    <article
                      key={t.id}
                      draggable={puedeMover}
                      role="button"
                      tabIndex={0}
                      aria-label={`Abrir detalle de ${t.candidatoNombre}`}
                      onDragStart={(e: DragEvent<HTMLElement>) => {
                        if (!puedeMover) return;
                        e.dataTransfer?.setData('text/plain', t.id);
                        setDragId(t.id);
                      }}
                      onDragEnd={() => setDragId(null)}
                      onClick={() => setDetalle(t)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          setDetalle(t);
                        }
                      }}
                      className={`${puedeMover ? 'cursor-grab' : 'cursor-pointer'} rounded-lg border border-l-[3px] border-line border-l-ink bg-paper p-3 shadow-sm transition hover:bg-surface focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink ${dragId === t.id ? 'opacity-40' : ''}`}
                    >
                      <p className="text-sm font-semibold">{t.candidatoNombre} · {t.cargo}</p>
                      <p className="mt-1 text-[12px] text-muted">{t.familia}</p>
                      {t.fechaEntrevista && <p className="mt-1 text-[12px] tabular-nums text-muted">{t.fechaEntrevista} {t.horaEntrevista ?? ''}</p>}
                      <div className="mt-2 flex gap-1">
                        <Chip tone={t.informeIaEstado === 'listo' ? 'exito' : 'neutral'} className="!h-6 !text-[11px]">
                          {t.informeIaEstado === 'listo' ? 'Informe IA' : (TRANSCRIPCION[t.transcriptStatus] ?? t.transcriptStatus)}
                        </Chip>
                      </div>
                    </article>
                  ))}
                  {items.length > limite && (
                    <Button sm variant="ghost" className="w-full" onClick={() => setLimites((l) => ({ ...l, [nombre]: limite + 10 }))}>
                      Ver 10 más ({items.length - limite} restantes)
                    </Button>
                  )}
                </div>
              </section>
            );
          })}
        </div>
      )}

      {detalle && (
        <DetalleDrawer
          tarea={detalle}
          cerrar={() => setDetalle(null)}
          onMover={(etapa) => {
            soltar(etapa, detalle.id);
            setDetalle(null);
          }}
        />
      )}

      {asignar && (
        <Modal titulo={`Asignar responsable para ${asignar.etapa}`} cerrar={() => setAsignar(null)}>
          <Select aria-label="Responsable" value={responsableId} onChange={(e) => setResponsableId(e.target.value)} className="w-full">
            <option value="">Selecciona…</option>
            {evaluadores?.map((u) => <option key={u.id} value={u.id}>{u.nombre}</option>)}
          </Select>
          <div className="mt-4 flex justify-end gap-2">
            <Button sm variant="ghost" onClick={() => setAsignar(null)}>Cancelar</Button>
            <Button sm disabled={!responsableId || guardando} onClick={() => void asignarYMover()}>Asignar y mover</Button>
          </div>
        </Modal>
      )}

      {entrevista && (
        <Modal titulo={`Agendar entrevista de ${entrevista.tarea.candidatoNombre}`} cerrar={() => setEntrevista(null)}>
          <div className="grid gap-3 sm:grid-cols-2">
            <Input aria-label="Fecha de entrevista" type="date" value={fecha} onChange={(e) => setFecha(e.target.value)} />
            <Input aria-label="Hora de entrevista" type="time" value={hora} onChange={(e) => setHora(e.target.value)} />
          </div>
          <div className="mt-3 rounded-lg border border-line bg-surface p-3 text-[12px]">
            {conexionGoogle ? (
              <label className="flex items-start gap-2 text-ink">
                <input
                  type="checkbox"
                  className="mt-0.5 h-4 w-4 accent-ink"
                  checked={agregarGoogle}
                  onChange={(e) => setAgregarGoogle(e.target.checked)}
                />
                <span>
                  Añadir también a mi Google Calendar
                  <span className="block text-[11px] text-muted">{conexionGoogle.email}</span>
                </span>
              </label>
            ) : (
              <p className="text-muted">
                ¿Quieres ver la entrevista en tu Google Calendar?{' '}
                <LinkButton to="/ajustes" className="ml-1">Conecta tu cuenta en Ajustes</LinkButton>
              </p>
            )}
          </div>
          <div className="mt-4 flex justify-end gap-2">
            <Button sm variant="ghost" onClick={() => setEntrevista(null)}>Cancelar</Button>
            <Button sm disabled={!fecha || guardando} onClick={() => void agendar()}>Crear reunión de Teams</Button>
          </div>
        </Modal>
      )}
    </>
  );
}

function DetalleDrawer({
  tarea,
  cerrar,
  onMover,
}: {
  tarea: TareaTableroM365;
  cerrar: () => void;
  onMover: (etapa: EtapaPlanner) => void;
}) {
  const { usuario } = useSesion();
  const puedeAgendar = usuario ? puede(usuario.rol, 'agendarEntrevista') : false;
  const puedeMover = usuario ? puede(usuario.rol, 'moverPlanner') : false;
  const esAdmin = usuario?.rol === 'admin';
  const { datos: solicitud } = useCarga(() => apiSolicitudes.obtener(tarea.solicitudId), [tarea.solicitudId]);
  const { datos: documentos } = useCarga(() => apiDocumentos.listar(tarea.solicitudId), [tarea.solicitudId]);
  const enlaceGoogle = enlaceGoogleCalendar(
    solicitud?.organizadorGoogleEventUrl
      ?? (solicitud?.calendarioTipo === 'google' ? solicitud.calendarEventUrl : null),
  );
  const puedeEntrar = puedeEntrarReunion({
    fechaEntrevista: solicitud?.fechaEntrevista ?? tarea.fechaEntrevista ?? null,
    horaEntrevista: solicitud?.horaEntrevista ?? tarea.horaEntrevista ?? null,
    reunionFinEn: solicitud?.reunionFinEn ?? null,
    resultadoProceso: solicitud?.resultadoProceso ?? null,
  }, tarea.joinWebUrl);
  const indiceActual = COLUMNAS.indexOf(tarea.etapaPlanner);
  const etapasDestino = !puedeMover ? [] : COLUMNAS.filter((etapa, indice) =>
    indice !== indiceActual &&
    (esAdmin || (indice === indiceActual + 1)) &&
    (etapa !== 'Entrevista Agendada' || puedeAgendar));

  useEffect(() => {
    const alPresionar = (e: KeyboardEvent) => {
      if (e.key === 'Escape') cerrar();
    };
    window.addEventListener('keydown', alPresionar);
    return () => window.removeEventListener('keydown', alPresionar);
  }, [cerrar]);

  return (
    <div className="fixed inset-0 z-50 bg-ink/40" onMouseDown={cerrar}>
      <aside
        role="dialog"
        aria-modal="true"
        className="ml-auto flex h-full w-full max-w-[480px] flex-col overflow-y-auto border-l border-line bg-paper p-5 shadow-2xl"
        onMouseDown={(e) => e.stopPropagation()}
        aria-label={`Detalle de ${tarea.candidatoNombre}`}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-[17px] font-semibold">{tarea.candidatoNombre}</h2>
            <p className="mt-1 text-[13px] text-muted">{tarea.cargo} · {tarea.familia}</p>
          </div>
          <Button sm variant="ghost" onClick={cerrar}>Cerrar</Button>
        </div>

        <dl className="mt-5 grid gap-3 text-[13px] sm:grid-cols-2">
          <Dato label="Etapa">{tarea.etapaPlanner}</Dato>
          <Dato label="Responsable">{tarea.responsableNombre ?? 'Sin asignar'}</Dato>
          <Dato label="Entrevista">
            {tarea.fechaEntrevista ? `${tarea.fechaEntrevista} ${tarea.horaEntrevista ?? ''}` : 'Por agendar'}
          </Dato>
          <Dato label="Carpeta">
            {tarea.sharepointFolderUrl ? (
              <a
                className="inline-flex h-8 items-center rounded-lg border border-line px-2.5 text-[12px] font-medium transition hover:bg-surface"
                href={tarea.sharepointFolderUrl}
                target="_blank"
                rel="noreferrer"
              >
                Abrir carpeta
              </a>
            ) : 'Pendiente'}
          </Dato>
        </dl>

        <div className="mt-4 border-t border-line pt-4">
          <p className="text-[12px] font-medium text-ink">Mover etapa</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {etapasDestino.length === 0 && (
              <p className="text-[12px] text-muted">No hay movimientos disponibles para tu rol.</p>
            )}
            {etapasDestino.map((etapa) => (
              <Button key={etapa} sm variant="ghost" onClick={() => onMover(etapa)}>
                {etapa}
              </Button>
            ))}
          </div>
        </div>

        {puedeEntrar && (
          <a className="mt-4 inline-flex w-fit items-center gap-2 rounded-lg border border-line px-3 py-2 text-[13px] font-medium hover:bg-surface" href={tarea.joinWebUrl!} target="_blank" rel="noreferrer">
            <span className="material-symbols-rounded text-[18px]" aria-hidden>videocam</span>
            Entrar a Teams
          </a>
        )}

        {enlaceGoogle && (
          <a className="mt-2 inline-flex w-fit items-center gap-2 rounded-lg border border-line px-3 py-2 text-[13px] font-medium hover:bg-surface" href={enlaceGoogle} target="_blank" rel="noreferrer">
            <span className="material-symbols-rounded text-[18px]" aria-hidden>calendar_month</span>
            Ver en Google Calendar
          </a>
        )}

        <section className="mt-6">
          <h3 className="text-[13px] font-semibold">Documentos</h3>
          {!documentos?.length ? <p className="mt-2 text-[12px] text-muted">Sin documentos registrados.</p> : (
            <ul className="mt-2 space-y-2 text-[13px]">
              {documentos.map((d: Documento) => (
                <li key={d.id} className="flex items-center justify-between gap-2 border-b border-line pb-2 last:border-0">
                  <span>{d.nombreOriginal}</span>
                  {d.url ? (
                    <a
                      className="inline-flex h-7 items-center rounded-lg border border-line px-2 text-[11px] font-medium transition hover:bg-surface"
                      href={d.url}
                      target="_blank"
                      rel="noreferrer"
                    >
                      Abrir
                    </a>
                  ) : null}
                </li>
              ))}
            </ul>
          )}
        </section>

        {solicitud && (
          <section className="mt-6 border-t border-line pt-4 text-[13px]">
            <h3 className="font-semibold">Solicitud</h3>
            <p className="mt-2 text-muted">{solicitud.observaciones || 'Sin observaciones.'}</p>
            <LinkButton to={`/solicitudes/${solicitud.id}`} className="mt-3">Ver ficha completa</LinkButton>
          </section>
        )}
      </aside>
    </div>
  );
}
