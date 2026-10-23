// Drawer de detalle con informe de selección (ERS RF-SEG-03/04).
import { useEffect, useState } from 'react';
import { useToast } from './useToast';
import { Alert, Avatar, Button, Chip, Field, Input, Select, Textarea } from './ui';
import { CATEGORIAS, COMPETENCIAS_5 } from '../lib/constants';
import { canEdit, puedeAprobar } from '../lib/logic';
import { usaFixtures } from '../lib/api';
import { useStore } from '../lib/useStore';
import type { Categoria, Solicitud } from '../lib/types';

type Tab = 'cv' | 'ent' | 'inf' | 'age';

export function DetalleDrawer({ id, onClose }: { id: string; onClose: () => void }) {
  const { state, dispatch } = useStore();
  const toast = useToast();
  const [tab, setTab] = useState<Tab>('cv');
  const [msg, setMsg] = useState('');
  const d = state.solicitudes.find((s) => s.id === id);
  const [draft, setDraft] = useState<Solicitud | null>(d ?? null);

  useEffect(() => {
    setDraft(d ?? null);
    setTab('cv');
    setMsg('');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  if (!draft) return null;
  const editable = usaFixtures && canEdit(state.rol);
  const upd = (patch: Partial<Solicitud>) => { if (editable) setDraft((p) => (p ? { ...p, ...patch } : p)); };

  const aprob = puedeAprobar(state.rol, draft.categoria);

  function guardarBorrador() {
    if (!editable) { setMsg('Guardado no disponible: solo lectura.'); return; }
    dispatch({ type: 'UPDATE_SOLICITUD', id: draft!.id, patch: draft! });
    dispatch({ type: 'EVENTO', texto: `Borrador #${draft!.id} guardado por ${state.rol}` });
    setMsg('Demo: borrador y evento simulados, sin persistencia real.');
    toast('Demo: guardado de borrador simulado');
  }

  function aprobar() {
    if (!editable) { setMsg('Aprobación no disponible: integración de escritura pendiente o rol sin permiso.'); return; }
    if (!aprob.ok) {
      setMsg(aprob.error!);
      if (!draft!.categoria) setTab('inf');
      return;
    }
    dispatch({ type: 'UPDATE_SOLICITUD', id: draft!.id, patch: draft! });
    dispatch({ type: 'APROBAR', id: draft!.id, categoria: draft!.categoria as Categoria });
    dispatch({ type: 'NOTIF', texto: `Informe terminado: ${draft!.nombre} (${draft!.categoria})`, para: 'analista' });
    setMsg('Demo: aprobación y cambio de estado simulados. No se envió correo ni se sincronizó Planner.');
    toast('Demo: aprobación simulada, sin envío real');
  }

  const TABS: [Tab, string][] = [
    ['cv', 'CV'],
    ['ent', `Entrevista - ${draft.nombre}`],
    ['inf', 'Informe selección'],
    ['age', 'Agendar / Enviar'],
  ];

  return (
    <>
      <div className="fixed inset-0 bg-ink/40 z-40" onClick={onClose} />
      <div className="fixed top-0 right-0 w-[min(620px,96vw)] h-screen bg-paper z-50 p-7 overflow-y-auto border-l border-line rounded-tl-2xl">
        <div className="flex gap-3 items-start">
          <Avatar name={draft.nombre} size={48} />
          <div className="flex-1 min-w-0">
            <h2 className="text-2xl font-semibold">{draft.nombre}</h2>
            <div className="flex gap-1.5 mt-2 flex-wrap">
              <Chip solid>{draft.estado}</Chip>
              {draft.categoria && <Chip>{draft.categoria}</Chip>}
              {draft.ajuste && <Chip>Ajuste {draft.ajuste}</Chip>}
            </div>
          </div>
          <Button variant="ghost" sm onClick={onClose}>✕</Button>
        </div>

        <div className="grid gap-2 my-4" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(140px,1fr))' }}>
          {[['Cargo', draft.cargo], ['Familia', draft.familia], ['Ubicación', draft.ubicacion], ['Reclutador', draft.reclutador], ['Analista', draft.analista], ['Origen', draft.origen], ['CECO', draft.ceco], ['Entrevista', draft.fechaEntrev || 'Por agendar']].map(([k, v]) => (
            <div key={k} className="bg-surface border border-line rounded-lg px-2.5 py-2">
              <small className="block text-[11px] text-muted">{k}</small>
              <b className="text-[13px] font-semibold">{v}</b>
            </div>
          ))}
        </div>

        <div className="flex gap-1.5 my-3 flex-wrap">
          {TABS.map(([t, label]) => (
            <button
              key={t}
              onClick={() => setTab(t)}
              className={`border rounded-full h-8 px-3.5 text-[13px] font-medium ${tab === t ? 'bg-ink text-paper border-ink' : 'bg-paper text-muted border-line hover:border-ink hover:text-ink'}`}
            >
              {label}
            </button>
          ))}
        </div>

        <Alert tone="info">{usaFixtures ? 'Demo: documentos y cambios simulados, sin carga de archivos, correo ni sincronización real.' : 'Solo lectura: guardado, aprobación y documentos pendientes de integración.'}</Alert>
        <fieldset disabled={!editable}>
          {tab === 'cv' && (
            <div className="space-y-3">
              <div className="flex gap-3 items-center bg-paper border border-line rounded-xl p-3.5">
                <span className="material-symbols-rounded text-xl">picture_as_pdf</span>
                <div className="flex-1 min-w-0">
                  <b>{draft.cv}</b>
                  <br />
                  <span className="text-xs text-muted">{draft.cv}</span>
                </div>
              </div>
              <div className="flex gap-3 items-center bg-paper border border-line rounded-xl p-3.5">
                <span className="material-symbols-rounded text-xl">description</span>
                <div>
                  <b>{draft.descriptor}</b>
                  <br />
                  <span className="text-xs text-muted">Descriptor del cargo</span>
                </div>
              </div>
              {draft.aspectos && (
                <div className="bg-surface border border-line rounded-lg p-3">
                  <small className="text-muted">Aspectos a indagar</small>
                  <div className="text-[13px] mt-1">{draft.aspectos}</div>
                </div>
              )}
            </div>
          )}

          {tab === 'ent' && !usaFixtures && <Alert tone="info">Notas no disponibles: el listado no incluye el detalle de la entrevista.</Alert>}
          {tab === 'ent' && usaFixtures && (
            <>
              <Alert tone="info"><b>Entrevista {draft.nombre}.docx</b> — el evaluador anota aquí durante la video llamada.</Alert>
              <Field label="Notas de entrevista">
                <Textarea rows={6} value={draft.notas} onChange={(e) => upd({ notas: e.target.value })} />
              </Field>
            </>
          )}

          {tab === 'inf' && !usaFixtures && <Alert tone="info">Evaluación no disponible: falta conectar el detalle del informe. No se han cargado puntuaciones ni evidencia.</Alert>}
          {tab === 'inf' && usaFixtures && (
            <>
              <Alert tone="warn">Plantilla genérica (la empresa no entrega el archivo). Escala 1-5 + evidencia citada. Sin evidencia → declarar, no inventar.</Alert>
              {COMPETENCIAS_5.map((c, i) => (
                <Field key={c} label={c}>
                  <div className="flex gap-1.5 flex-wrap">
                    {[1, 2, 3, 4, 5].map((v) => (
                      <label key={v} className={`border rounded-full h-8 px-3.5 cursor-pointer text-[13px] inline-flex items-center gap-1.5 ${draft.scores[i] === v ? 'border-ink bg-surface' : 'border-line'}`}>
                        <input type="radio" name={`sc${i}`} checked={draft.scores[i] === v} onChange={() => { const s = [...draft.scores]; s[i] = v; upd({ scores: s }); }} />
                        {v}
                      </label>
                    ))}
                  </div>
                </Field>
              ))}
              <Field label="Evidencia / citas"><Textarea rows={2} value={draft.evidencia} onChange={(e) => upd({ evidencia: e.target.value })} /></Field>
              <Field label="Síntesis"><Textarea rows={2} value={draft.sintesis} onChange={(e) => upd({ sintesis: e.target.value })} /></Field>
              <div className="grid grid-cols-2 gap-2 mt-2">
                <Field label="Fortalezas"><Textarea rows={2} value={draft.fortalezas} onChange={(e) => upd({ fortalezas: e.target.value })} /></Field>
                <Field label="Brechas"><Textarea rows={2} value={draft.brechas} onChange={(e) => upd({ brechas: e.target.value })} /></Field>
              </div>
              <div className="grid grid-cols-2 gap-2 mt-2">
                <Field label="Ajuste cargo">
                  <Select value={draft.ajuste} onChange={(e) => upd({ ajuste: e.target.value as Solicitud['ajuste'] })}>
                    <option value="">—</option>
                    <option>ALTO</option>
                    <option>MEDIO</option>
                    <option>BAJO</option>
                  </Select>
                </Field>
                <Field label="Categoría final">
                  <Select value={draft.categoria} onChange={(e) => upd({ categoria: e.target.value as Categoria })}>
                    <option value="">—</option>
                    {CATEGORIAS.map((c) => <option key={c}>{c}</option>)}
                  </Select>
                </Field>
              </div>
            </>
          )}

          {tab === 'age' && (
            <div>
              <h3 className="text-base font-semibold">Agendar + cierre</h3>
              <div className="mt-2">
                <Field label="Fecha entrevista">
                  <Input value={draft.fechaEntrev} placeholder="Ej: 10/09 12:30" onChange={(e) => upd({ fechaEntrev: e.target.value, estado: draft.estado === 'Evaluación Recibida' ? 'Entrevista Agendada' : draft.estado })} />
                </Field>
              </div>
              <p className="text-muted text-sm mt-2">En demo se simulan los estados de agenda y aprobación. No se envían correos ni invitaciones reales.</p>
              <p className="text-[13px] mt-2">{draft.nombre} - {draft.cargo}</p>
            </div>
          )}
        </fieldset>

        <div className="sticky bottom-0 bg-paper pt-3.5 pb-1 flex gap-2 border-t border-line mt-3.5">
          <Button variant="ghost" className="flex-1 !h-12" disabled={!editable} onClick={guardarBorrador}>Guardar borrador</Button>
          <Button className="flex-1 !h-12" disabled={!editable || !aprob.ok} onClick={aprobar}>
            {state.rol === 'evaluador' || state.rol === 'admin' ? 'Aprobar y Enviar al analista' : 'Solo evaluador aprueba'}
          </Button>
        </div>
        {msg && <p className="text-muted text-sm mt-2">{msg}</p>}
      </div>
    </>
  );
}
