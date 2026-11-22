// Planner: un solo tablero construido desde los buckets y tareas reales de Microsoft Planner.
import { useMemo, useState, type DragEvent } from 'react';
import { Link } from 'react-router-dom';
import { mensajeError } from '../api/cliente';
import { apiM365 } from '../api/m365';
import { apiSolicitudes } from '../api/solicitudes';
import { apiUsuarios } from '../api/usuarios';
import { AgendaTeamsM365 } from '../components/m365/PanelesM365';
import { Alert, Button, Card, Chip, Empty, Input, PageHeader, Select } from '../components/ui';
import { ETAPAS_PLANNER } from '../lib/catalogos';
import type { EtapaPlanner, TareaTableroM365 } from '../lib/types';
import { useCarga } from '../lib/useCarga';

export function PlannerPage() {
  const { datos, cargando, error, recargar } = useCarga(() => apiM365.tablero(), []);
  const [q, setQ] = useState('');
  const [familia, setFamilia] = useState('');
  const [dragId, setDragId] = useState<string | null>(null);
  const [detalle, setDetalle] = useState<TareaTableroM365 | null>(null);
  const [mover, setMover] = useState<{ tarea: TareaTableroM365; etapa: EtapaPlanner } | null>(null);
  const [entrevista, setEntrevista] = useState<{ tarea: TareaTableroM365; etapa: EtapaPlanner } | null>(null);
  const [fecha, setFecha] = useState('');
  const [hora, setHora] = useState('10:00');
  const [asignar, setAsignar] = useState<{ tarea: TareaTableroM365; etapa: EtapaPlanner } | null>(null);
  const [responsableId, setResponsableId] = useState('');
  const [guardando, setGuardando] = useState(false);
  const [errorAccion, setErrorAccion] = useState('');
  const { datos: evaluadores } = useCarga(() => apiUsuarios.listar('evaluador'), []);

  const tareas = datos?.tareas ?? [];
  const buckets = useMemo(() => {
    const reales = datos?.buckets ?? [];
    const orden = new Map(ETAPAS_PLANNER.map((e, i) => [e, i]));
    return [...reales].sort((a, b) => (orden.get(a.nombre as EtapaPlanner) ?? 99) - (orden.get(b.nombre as EtapaPlanner) ?? 99));
  }, [datos?.buckets]);

  const visibles = tareas.filter((t) =>
    (!q || `${t.candidatoNombre} ${t.cargo}`.toLowerCase().includes(q.toLowerCase())) &&
    (!familia || t.familia === familia),
  );

  function soltar(etapa: string, id?: string) {
    const tareaId = id ?? dragId;
    setDragId(null);
    const tarea = tareas.find((t) => t.id === tareaId);
    if (!tarea || tarea.bucketNombre === etapa) return;
    if (!ETAPAS_PLANNER.includes(etapa as EtapaPlanner)) {
      setErrorAccion(`El bucket "${etapa}" no corresponde a una etapa del proceso.`);
      return;
    }
    const destino = etapa as EtapaPlanner;
    if (!tarea.responsableId) {
      setAsignar({ tarea, etapa: destino });
      return;
    }
    if (destino === 'Entrevista Agendada') {
      setEntrevista({ tarea, etapa: destino });
      setFecha(tarea.fechaEntrevista ?? new Date().toISOString().slice(0, 10));
      setHora(tarea.horaEntrevista ?? '10:00');
      return;
    }
    setMover({ tarea, etapa: destino });
  }

  async function moverTarea(tarea: TareaTableroM365, etapa: EtapaPlanner) {
    setGuardando(true);
    setErrorAccion('');
    try {
      await apiSolicitudes.moverPlanner(tarea.solicitudId, etapa, tarea.fechaEntrevista ?? undefined);
      setMover(null);
      setDetalle(null);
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
    setGuardando(true);
    setErrorAccion('');
    try {
      await apiM365.agendar(entrevista.tarea.solicitudId, fecha, hora);
      setEntrevista(null);
      setDetalle(null);
      await recargar();
    } catch (e) {
      setErrorAccion(mensajeError(e));
    } finally {
      setGuardando(false);
    }
  }

  const familias = [...new Set(tareas.map((t) => t.familia))].sort();

  return (
    <>
      <PageHeader
        title="Planner"
        subtitle="Tablero real de Microsoft Planner. Mueve una tarjeta para cambiar la etapa."
        actions={<Button variant="ghost" sm onClick={() => void recargar()} disabled={guardando}>Actualizar</Button>}
      />
      {(error || errorAccion) && <Alert tone="err">{error ?? errorAccion}</Alert>}
      <AgendaTeamsM365 />

      <div className="mb-4 flex flex-wrap gap-2">
        <Input aria-label="Buscar" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar candidato o cargo" className="!h-9 !w-auto" />
        <Select aria-label="Filtrar por familia" value={familia} onChange={(e) => setFamilia(e.target.value)} className="!h-9 !w-auto">
          <option value="">Todas las familias</option>
          {familias.map((f) => <option key={f}>{f}</option>)}
        </Select>
      </div>

      {detalle && (
        <Card className="mb-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-[15px] font-semibold">{detalle.candidatoNombre} · {detalle.cargo}</h2>
              <p className="mt-1 text-[12px] text-muted">{detalle.familia} · {detalle.etapaPlanner} · {detalle.responsableNombre ?? 'Sin responsable'}</p>
            </div>
            <Button sm variant="ghost" onClick={() => setDetalle(null)}>Cerrar</Button>
          </div>
          <div className="mt-4 grid gap-3 text-[13px] sm:grid-cols-2">
            <p>Entrevista: {detalle.fechaEntrevista ? `${detalle.fechaEntrevista} ${detalle.horaEntrevista ?? ''}` : 'Por agendar'}</p>
            <p>Transcripción: {detalle.transcriptStatus}</p>
            <p>Informe IA: {detalle.informeIaEstado}</p>
            <p>
              SharePoint:{' '}
              {detalle.sharepointFolderUrl ? (
                <a className="underline" href={detalle.sharepointFolderUrl} target="_blank" rel="noreferrer">Abrir carpeta</a>
              ) : 'Pendiente'}
            </p>
            {detalle.joinWebUrl && <a className="underline" href={detalle.joinWebUrl} target="_blank" rel="noreferrer">Entrar a Teams</a>}
            <Link className="underline" to={`/solicitudes/${detalle.solicitudId}`}>Ver ficha completa</Link>
          </div>
        </Card>
      )}

      {asignar && (
        <Card className="mb-4">
          <h2 className="text-[14px] font-semibold">Asignar responsable para mover a {asignar.etapa}</h2>
          <div className="mt-3 flex flex-wrap items-end gap-2">
            <Select aria-label="Responsable" value={responsableId} onChange={(e) => setResponsableId(e.target.value)} className="!h-9 !w-auto">
              <option value="">Selecciona…</option>
              {evaluadores?.map((u) => <option key={u.id} value={u.id}>{u.nombre}</option>)}
            </Select>
            <Button sm disabled={!responsableId || guardando} onClick={() => void asignarYMover()}>Asignar y mover</Button>
            <Button sm variant="ghost" onClick={() => setAsignar(null)}>Cancelar</Button>
          </div>
        </Card>
      )}

      {entrevista && (
        <Card className="mb-4">
          <h2 className="text-[14px] font-semibold">Agendar entrevista de {entrevista.tarea.candidatoNombre}</h2>
          <div className="mt-3 flex flex-wrap items-end gap-2">
            <Input aria-label="Fecha de entrevista" type="date" value={fecha} onChange={(e) => setFecha(e.target.value)} className="!h-9 !w-auto" />
            <Input aria-label="Hora de entrevista" type="time" value={hora} onChange={(e) => setHora(e.target.value)} className="!h-9 !w-auto" />
            <Button sm disabled={!fecha || guardando} onClick={() => void agendar()}>Crear reunión de Teams</Button>
            <Button sm variant="ghost" onClick={() => setEntrevista(null)}>Cancelar</Button>
          </div>
        </Card>
      )}

      {mover && (
        <Card className="mb-4">
          <p className="text-[13px]">Mover a <b>{mover.tarea.candidatoNombre}</b> a <b>{mover.etapa}</b>.</p>
          <div className="mt-3 flex gap-2">
            <Button sm disabled={guardando} onClick={() => void moverTarea(mover.tarea, mover.etapa)}>Confirmar</Button>
            <Button sm variant="ghost" onClick={() => setMover(null)}>Cancelar</Button>
          </div>
        </Card>
      )}

      {cargando ? <Empty>Cargando Planner…</Empty> : !datos ? <Empty>Configura Microsoft 365 para ver el tablero.</Empty> : (
        <div className="grid items-stretch gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {buckets.map((bucket) => {
            const items = visibles.filter((t) => t.bucketId === bucket.id);
            return (
              <div
                key={bucket.id}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  soltar(bucket.nombre, e.dataTransfer?.getData('text/plain') || undefined);
                }}
                className="min-h-[160px] rounded-xl px-2 py-2 ring-1 ring-transparent transition hover:ring-line"
              >
                <div className="mb-2 flex items-center gap-2 text-[13px] font-semibold">
                  {bucket.nombre}
                  <span className="rounded-full border border-line bg-surface px-2 py-0.5 text-[11px] tabular-nums">{items.length}</span>
                </div>
                <div className="space-y-2">
                  {items.length === 0 && <Empty>Sin tarjetas</Empty>}
                  {items.map((t) => (
                    <article
                      key={t.id}
                      draggable
                      onDragStart={(e: DragEvent<HTMLElement>) => {
                        e.dataTransfer?.setData('text/plain', t.id);
                        setDragId(t.id);
                      }}
                      onDragEnd={() => setDragId(null)}
                      onClick={() => setDetalle(t)}
                      className={`cursor-grab rounded-lg border border-l-[3px] border-line border-l-ink bg-paper p-2.5 shadow-sm transition hover:bg-surface ${dragId === t.id ? 'opacity-40' : ''}`}
                    >
                      <p className="text-sm font-semibold">{t.candidatoNombre} · {t.cargo}</p>
                      <p className="mt-1 text-[12px] text-muted">{t.familia}</p>
                      {t.fechaEntrevista && <p className="mt-1 text-[12px] tabular-nums text-muted">{t.fechaEntrevista} {t.horaEntrevista ?? ''}</p>}
                      <div className="mt-2 flex gap-1">
                        <Chip tone={t.informeIaEstado === 'listo' ? 'mint' : 'neutral'} className="!h-6 !text-[11px]">
                          {t.informeIaEstado === 'listo' ? 'Informe IA' : t.transcriptStatus}
                        </Chip>
                      </div>
                    </article>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </>
  );
}
