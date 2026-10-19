// Drawer de detalle con informe de selección (ERS RF-SEG-03/04, DEV-06).
// El informe es un borrador persistente en la base: guardar y recargar lo
// recupera completo. Aprobar exige rol, asignación, entrevista realizada e
// informe completo (lo valida el servidor) y no simula envíos de correo.
import { useState, type ReactNode } from 'react';
import { useToast } from './useToast';
import { Alert, Avatar, Button, Chip, Field, Input, Select, Textarea } from './ui';
import { CATEGORIAS } from '../lib/constants';
import { ErrorOperacion, textoError } from '../lib/acciones';
import { guardarArchivo } from '../lib/descargas';
import { aInputLocal, desdeInputLocal, evaluacionVacia, fechaHoraLegible, puedeAprobar, puedeMover } from '../lib/logic';
import { puede } from '../lib/permisos';
import { useCarga } from '../lib/useCarga';
import { useAcciones, useStore } from '../lib/useStore';
import type { Ajuste, Categoria, Documento, Evaluacion } from '../lib/types';

type Tab = 'docs' | 'ent' | 'inf' | 'age';

export function DetalleDrawer({ id, onClose }: { id: string; onClose: () => void }) {
  const { api, state } = useStore();
  const acciones = useAcciones();
  const carga = useCarga(id, () =>
    Promise.all([acciones.leer(() => api.obtenerEvaluacion(id)), acciones.leer(() => api.listarDocumentos(id))]),
  );
  const d = state.solicitudes.find((s) => s.id === id);
  if (!d) return null;

  if (!carga.datos) {
    return (
      <Marco titulo={d.nombre} onClose={onClose}>
        {carga.error ? (
          <>
            <Alert tone="err">No se pudo cargar el detalle: {carga.error}</Alert>
            <Button onClick={carga.recargar}>Reintentar</Button>
          </>
        ) : (
          <p className="text-muted text-sm" role="status">Cargando detalle…</p>
        )}
      </Marco>
    );
  }
  const [evaluacion, documentos] = carga.datos;
  return <DetalleCargado key={id} id={id} onClose={onClose} evaluacionInicial={evaluacion} documentos={documentos} />;
}

function Marco({ titulo, onClose, children }: { titulo: string; onClose: () => void; children: ReactNode }) {
  return (
    <>
      <div className="fixed inset-0 bg-ink/40 z-40" onClick={onClose} />
      <div role="dialog" aria-label={`Detalle de ${titulo}`} className="fixed top-0 right-0 w-[min(620px,96vw)] h-screen bg-paper z-50 p-7 overflow-y-auto border-l border-line rounded-tl-2xl">
        {children}
      </div>
    </>
  );
}

function DetalleCargado({ id, onClose, evaluacionInicial, documentos }: {
  id: string;
  onClose: () => void;
  evaluacionInicial: Evaluacion | null;
  documentos: Documento[];
}) {
  const { api, state, usuario } = useStore();
  const acciones = useAcciones();
  const toast = useToast();
  const d = state.solicitudes.find((s) => s.id === id);
  const [tab, setTab] = useState<Tab>('docs');
  const [msg, setMsg] = useState<{ tono: 'info' | 'err'; texto: string } | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [evaluacion, setEvaluacion] = useState<Evaluacion>(evaluacionInicial ?? evaluacionVacia(state.catalogos.competencias));
  const [categoria, setCategoria] = useState<Categoria>(evaluacionInicial?.categoria ?? '');
  const [fecha, setFecha] = useState(aInputLocal(d?.fechaEntrev ?? ''));

  const puedeEvaluar = puede(usuario, 'evaluacion:guardar');
  const aprobacion = puedeAprobar(usuario.rol, categoria);
  const aprobada = evaluacion.estado === 'aprobada';

  if (!d) return null;
  const solicitud = d;
  const upd = (patch: Partial<Evaluacion>) => setEvaluacion((e) => ({ ...e, ...patch }));

  async function correr(etiqueta: string, operacion: () => Promise<string>) {
    if (ocupado) return;
    setOcupado(true);
    setMsg(null);
    try {
      const texto = await operacion();
      setMsg({ tono: 'info', texto });
      toast(texto);
    } catch (err) {
      const detalle = err instanceof ErrorOperacion && Object.keys(err.campos).length
        ? Object.values(err.campos).join(' ')
        : textoError(err);
      setMsg({ tono: 'err', texto: `${etiqueta}: ${detalle}` });
    } finally {
      setOcupado(false);
    }
  }

  const guardarBorrador = () =>
    correr('No se guardó el borrador', async () => {
      setEvaluacion(await acciones.guardarEvaluacion(solicitud.id, evaluacion));
      return 'Borrador guardado.';
    });

  const aprobar = () =>
    correr('No se aprobó el informe', async () => {
      if (!aprobacion.ok) {
        if (!categoria) setTab('inf');
        throw new Error(aprobacion.error);
      }
      if (!window.confirm(`¿Aprobar el informe de ${solicitud.nombre} como "${categoria}"? No se podrá editar después.`)) {
        throw new Error('Aprobación cancelada.');
      }
      // Se guarda primero el borrador para aprobar exactamente lo que se ve.
      const guardada = await acciones.guardarEvaluacion(solicitud.id, evaluacion);
      setEvaluacion(guardada);
      await acciones.aprobarEvaluacion(solicitud.id, categoria, guardada.ajuste as Ajuste);
      setEvaluacion({ ...guardada, estado: 'aprobada', categoria });
      return 'Informe aprobado: la solicitud pasó a Informe enviado y se notificó al analista en la plataforma.';
    });

  const agendar = () =>
    correr('No se agendó', async () => {
      const iso = desdeInputLocal(fecha);
      if (!iso) throw new Error('Indica fecha y hora de la entrevista.');
      await acciones.actualizarSolicitud(solicitud, { fechaEntrevista: iso });
      return 'Entrevista agendada.';
    });

  const asignar = (evaluadorId: string) =>
    correr('No se asignó', async () => {
      await acciones.actualizarSolicitud(solicitud, { evaluadorId });
      return 'Evaluador asignado y notificado.';
    });

  const marcarRealizada = () =>
    correr('No se cambió el estado', async () => {
      await acciones.transicionar(solicitud, 'Entrevista Realizada');
      return 'Entrevista marcada como realizada.';
    });

  async function descargar(documento: Documento) {
    try {
      guardarArchivo(await acciones.leer(() => api.descargarDocumento(documento.id)), documento.nombre);
    } catch (err) {
      setMsg({ tono: 'err', texto: `No se pudo descargar ${documento.nombre}: ${textoError(err)}` });
    }
  }

  const TABS: [Tab, string][] = [
    ['docs', 'Documentos'],
    ['ent', 'Entrevista'],
    ['inf', 'Informe selección'],
    ['age', 'Agenda y asignación'],
  ];
  const soloLectura = !puedeEvaluar || aprobada;

  return (
    <Marco titulo={d.nombre} onClose={onClose}>
        <div className="flex gap-3 items-start">
          <Avatar name={d.nombre} size={48} />
          <div className="flex-1 min-w-0">
            <h2 className="text-2xl font-semibold">{d.nombre}</h2>
            <div className="flex gap-1.5 mt-2 flex-wrap">
              <Chip solid>{d.estado}</Chip>
              {d.categoria && <Chip>{d.categoria}</Chip>}
              {d.ajuste && <Chip>Ajuste {d.ajuste}</Chip>}
            </div>
          </div>
          <Button variant="ghost" sm aria-label="Cerrar" onClick={onClose}>✕</Button>
        </div>

        <div className="grid gap-2 my-4" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(140px,1fr))' }}>
          {[['Cargo', d.cargo], ['Familia', d.familia], ['Ubicación', d.ubicacion], ['Reclutador', d.reclutador], ['Analista', d.analista || '—'], ['Evaluador', d.evaluador || 'Sin asignar'], ['Origen', d.origen], ['CECO', d.ceco], ['Entrevista', fechaHoraLegible(d.fechaEntrev) || 'Por agendar']].map(([k, v]) => (
            <div key={k} className="bg-surface border border-line rounded-lg px-2.5 py-2">
              <small className="block text-[11px] text-muted">{k}</small>
              <b className="text-[13px] font-semibold">{v}</b>
            </div>
          ))}
        </div>

        <div className="flex gap-1.5 my-3 flex-wrap" role="tablist">
          {TABS.map(([t, label]) => (
            <button
              key={t}
              role="tab"
              aria-selected={tab === t}
              onClick={() => setTab(t)}
              className={`border rounded-full h-8 px-3.5 text-[13px] font-medium ${tab === t ? 'bg-ink text-paper border-ink' : 'bg-paper text-muted border-line hover:border-ink hover:text-ink'}`}
            >
              {label}
            </button>
          ))}
        </div>


          <div>
            {tab === 'docs' && (
              <div className="space-y-3">
                {documentos.length === 0 && <p className="text-muted text-sm">Esta solicitud no tiene documentos registrados.</p>}
                {documentos.map((documento) => (
                  <div key={documento.id} className="flex gap-3 items-center bg-paper border border-line rounded-xl p-3.5">
                    <span className="material-symbols-rounded text-xl">{documento.tipo === 'cv' ? 'picture_as_pdf' : 'description'}</span>
                    <div className="flex-1 min-w-0">
                      <b className="break-all">{documento.nombre}</b>
                      <br />
                      <span className="text-xs text-muted">{documento.tipo === 'cv' ? 'CV' : documento.tipo === 'descriptor' ? 'Descriptor del cargo' : documento.tipo} · {(documento.bytes / 1024).toFixed(0)} KB</span>
                    </div>
                    <Button variant="ghost" sm onClick={() => void descargar(documento)}>Descargar</Button>
                  </div>
                ))}
                {d.aspectos && (
                  <div className="bg-surface border border-line rounded-lg p-3">
                    <small className="text-muted">Aspectos a indagar</small>
                    <div className="text-[13px] mt-1">{d.aspectos}</div>
                  </div>
                )}
              </div>
            )}

            {tab === 'ent' && (
              <Field label="Notas de entrevista">
                <Textarea rows={8} value={evaluacion.notas} disabled={soloLectura} onChange={(e) => upd({ notas: e.target.value })} />
              </Field>
            )}

            {tab === 'inf' && (
              <>
                <Alert tone="warn">Plantilla genérica: escala 1-5 con evidencia citada. Sin evidencia → declararlo, no inventar.</Alert>
                {evaluacion.competencias.map((c, i) => (
                  <Field key={c.competencia} label={c.competencia}>
                    <div className="flex gap-1.5 flex-wrap" role="radiogroup" aria-label={c.competencia}>
                      {[1, 2, 3, 4, 5].map((v) => (
                        <label key={v} className={`border rounded-full h-8 px-3.5 cursor-pointer text-[13px] inline-flex items-center gap-1.5 ${c.puntaje === v ? 'border-ink bg-surface' : 'border-line'}`}>
                          <input
                            type="radio"
                            name={`sc${i}`}
                            disabled={soloLectura}
                            checked={c.puntaje === v}
                            onChange={() => upd({ competencias: evaluacion.competencias.map((x, j) => (j === i ? { ...x, puntaje: v } : x)) })}
                          />
                          {v}
                        </label>
                      ))}
                    </div>
                  </Field>
                ))}
                <Field label="Evidencia / citas"><Textarea rows={2} disabled={soloLectura} value={evaluacion.evidencia} onChange={(e) => upd({ evidencia: e.target.value })} /></Field>
                <Field label="Síntesis"><Textarea rows={2} disabled={soloLectura} value={evaluacion.sintesis} onChange={(e) => upd({ sintesis: e.target.value })} /></Field>
                <div className="grid grid-cols-2 gap-2 mt-2">
                  <Field label="Fortalezas"><Textarea rows={2} disabled={soloLectura} value={evaluacion.fortalezas} onChange={(e) => upd({ fortalezas: e.target.value })} /></Field>
                  <Field label="Brechas"><Textarea rows={2} disabled={soloLectura} value={evaluacion.brechas} onChange={(e) => upd({ brechas: e.target.value })} /></Field>
                </div>
                <div className="grid grid-cols-2 gap-2 mt-2">
                  <Field label="Ajuste cargo">
                    <Select value={evaluacion.ajuste} disabled={soloLectura} onChange={(e) => upd({ ajuste: e.target.value as Ajuste })}>
                      <option value="">—</option>
                      <option>ALTO</option>
                      <option>MEDIO</option>
                      <option>BAJO</option>
                    </Select>
                  </Field>
                  <Field label="Categoría final">
                    <Select value={categoria} disabled={soloLectura} onChange={(e) => setCategoria(e.target.value as Categoria)}>
                      <option value="">—</option>
                      {CATEGORIAS.map((c) => <option key={c}>{c}</option>)}
                    </Select>
                  </Field>
                </div>
              </>
            )}

            {tab === 'age' && (
              <div className="grid gap-4">
                <Field label="Fecha y hora de entrevista">
                  <div className="flex gap-2">
                    <Input type="datetime-local" value={fecha} disabled={!puede(usuario, 'solicitud:transicionar')} onChange={(e) => setFecha(e.target.value)} />
                    {puede(usuario, 'solicitud:transicionar') && <Button variant="ghost" disabled={ocupado} onClick={() => void agendar()}>Agendar</Button>}
                  </div>
                </Field>
                {puede(usuario, 'solicitud:asignar') && (
                  <Field label="Evaluador asignado">
                    <Select value={d.evaluadorId} disabled={ocupado} onChange={(e) => e.target.value && void asignar(e.target.value)}>
                      <option value="">Sin asignar</option>
                      {state.catalogos.evaluadores.map((e) => <option key={e.id} value={e.id}>{e.nombre}</option>)}
                    </Select>
                  </Field>
                )}
                {puedeMover(usuario.rol, d.estado, 'Entrevista Realizada').ok && (
                  <Button variant="ghost" disabled={ocupado} onClick={() => void marcarRealizada()}>Marcar entrevista realizada</Button>
                )}
                <p className="text-muted text-sm">Agendar mueve la solicitud a <b>Entrevista Agendada</b>. Al aprobar el informe pasa a <b>Informe enviado</b> y se avisa al analista en la plataforma.</p>
              </div>
            )}
          </div>

        {msg && <div className="mt-3"><Alert tone={msg.tono}>{msg.texto}</Alert></div>}

        {puedeEvaluar && !aprobada && (
          <div className="sticky bottom-0 bg-paper pt-3.5 pb-1 flex gap-2 border-t border-line mt-3.5">
            <Button variant="ghost" className="flex-1 !h-12" disabled={ocupado} onClick={() => void guardarBorrador()}>Guardar borrador</Button>
            <Button className="flex-1 !h-12" disabled={ocupado || !aprobacion.ok || d.estado !== 'Entrevista Realizada'} onClick={() => void aprobar()}>
              {d.estado === 'Entrevista Realizada' ? 'Aprobar informe' : 'Aprobar (requiere entrevista realizada)'}
            </Button>
          </div>
        )}
        {aprobada && <p className="text-muted text-sm mt-3">Informe aprobado: solo lectura.</p>}
    </Marco>
  );
}
