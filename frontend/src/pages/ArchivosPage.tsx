// Archivos: navegación analista/mes/candidato con 3 archivos (ERS RF-SEG-02).
import { useState } from 'react';
import { useToast } from '../components/useToast';
import { Button, Card, Chip, Empty } from '../components/ui';
import { useStore } from '../lib/useStore';
import { usaFixtures } from '../lib/api';
import { canEdit } from '../lib/logic';

export function ArchivosPage() {
  const { state, dispatch } = useStore();
  const toast = useToast();
  const [path, setPath] = useState<string[]>([]);
  const [file, setFile] = useState<'' | 'cv' | 'ent' | 'inf'>('');
  const editable = usaFixtures && canEdit(state.rol);

  const grupos: Record<string, Record<string, typeof state.solicitudes>> = {};
  state.solicitudes.forEach((d) => {
    grupos[d.analista] = grupos[d.analista] ?? {};
    grupos[d.analista][d.mes] = grupos[d.analista][d.mes] ?? [];
    grupos[d.analista][d.mes].push(d);
  });

  let titulo = 'Analistas';
  let folders: { n: string; t: string; id: string }[] = [];
  let candidato: (typeof state.solicitudes)[number] | null = null;

  if (path.length === 0) {
    folders = Object.keys(grupos).map((a) => ({ n: a, t: 'analista', id: a }));
  } else if (path.length === 1) {
    folders = Object.keys(grupos[path[0]] ?? {}).map((m) => ({ n: m, t: 'mes', id: m }));
    titulo = `${path[0]} — meses`;
  } else if (path.length === 2) {
    folders = (grupos[path[0]]?.[path[1]] ?? []).map((d) => ({ n: `${d.nombre} - ${d.cargo}`, t: 'cand', id: d.id }));
    titulo = `${path[0]} / ${path[1]} — postulantes`;
  } else {
    candidato = (grupos[path[0]]?.[path[1]] ?? []).find((d) => d.id === path[2]) ?? null;
    folders = (grupos[path[0]]?.[path[1]] ?? []).map((d) => ({ n: `${d.nombre} - ${d.cargo}`, t: 'cand', id: d.id }));
    titulo = 'Postulantes';
  }

  const archivos = candidato && usaFixtures
    ? [
        { t: 'cv' as const, n: candidato.cv, desc: 'CV del postulante (pdf)' },
        { t: 'ent' as const, n: `Entrevista ${candidato.nombre}.docx`, desc: 'Notas de video llamada' },
        { t: 'inf' as const, n: `Informe selección - ${candidato.nombre}.xlsx`, desc: 'Informe con escalas por cargo' },
      ]
    : [];

  const crumbs = ['Reclutamiento', ...path.slice(0, 2), ...(path.length === 3 ? [candidato ? `${candidato.nombre} - ${candidato.cargo}` : 'No disponible'] : [])];

  return (
    <div>
      <p role="status" className="text-sm mb-4">{usaFixtures ? 'Demo: archivos y notas simulados. No se crean ni cargan documentos reales.' : 'Solo lectura: documentos y edición de notas pendientes de integración de almacenamiento y escritura.'}</p>
      <div className="flex gap-0.5 items-center text-[13px] mb-4 flex-wrap">
        {crumbs.map((c, i) => (
          <span key={i} className="flex items-center gap-0.5">
            {i > 0 && <span className="text-muted2">›</span>}
            <button className="rounded-full px-2.5 py-1.5 hover:bg-surface font-medium" onClick={() => { setPath(path.slice(0, i)); setFile(''); }}>{c}</button>
          </span>
        ))}
      </div>

      <div className="grid gap-7 items-start" style={{ gridTemplateColumns: 'minmax(0,1fr) minmax(0,1.25fr)' }}>
        <Card>
          <h3 className="text-base font-semibold">{titulo}</h3>
          <div className="mt-2.5">
            {folders.length === 0 && <Empty>Vacía.</Empty>}
            {folders.map((f) => (
              <button key={f.id} onClick={() => { setPath(f.t === 'cand' ? [...path.slice(0, 2), f.id] : [...path, f.id]); setFile(''); }} className="w-full text-left flex gap-3 items-center bg-paper border border-line rounded-xl px-4 py-3.5 mb-2.5 hover:bg-surface">
                <span className="material-symbols-rounded">folder</span>
                <b>{f.n}</b>
                <span className="ml-auto text-muted text-xs">{f.t}</span>
              </button>
            ))}
          </div>
        </Card>

        <Card>
          <div className="flex justify-between items-center">
            <h3 className="text-base font-semibold">{candidato ? `${candidato.nombre} - ${candidato.cargo}` : 'Archivos'}</h3>
            <Button variant="ghost" sm onClick={() => toast(usaFixtures ? 'Demo simulada: no se abre SharePoint.' : 'Integración con SharePoint pendiente; no se abrió ninguna carpeta.')}>Abrir en SharePoint ↗</Button>
          </div>
          <div className="mt-2.5">
            {!candidato && <Empty>Selecciona un postulante.</Empty>}
            {candidato && !usaFixtures && <Empty>Documentos no disponibles: almacenamiento pendiente de integración.</Empty>}
            {archivos.map((a) => (
              <button key={a.t} onClick={() => setFile(a.t)} className={`w-full text-left flex gap-3 items-center bg-paper border rounded-xl px-4 py-3.5 mb-2.5 hover:bg-surface ${file === a.t ? 'border-ink' : 'border-line'}`}>
                <span className="material-symbols-rounded text-xl">{a.t === 'cv' ? 'picture_as_pdf' : a.t === 'ent' ? 'description' : 'table_chart'}</span>
                <span className="flex-1 min-w-0">
                  <b>{a.n}</b>
                  <br />
                  <span className="text-xs text-muted">{a.desc}</span>
                </span>
                <span className="material-symbols-rounded text-muted2">chevron_right</span>
              </button>
            ))}

            {candidato && file === 'ent' && (
              <div className="mt-3">
                <Field disabled={!editable} label="Notas de entrevista (demo)" value={candidato.notas} onChange={(v) => { if (editable) dispatch({ type: 'UPDATE_SOLICITUD', id: candidato!.id, patch: { notas: v } }); }} />
                <Button disabled={!editable} sm className="mt-2" onClick={() => { if (!editable) return; dispatch({ type: 'EVENTO', texto: `Demo: notas #${candidato!.id} simuladas` }); toast('Demo: guardado de notas simulado, sin documento real'); }}>Guardar notas</Button>
              </div>
            )}
            {candidato && file === 'inf' && (
              <div className="mt-3 bg-surface border border-line rounded-xl p-4">
                <div className="flex gap-1.5 flex-wrap mb-2">
                  <Chip solid>{candidato.estado}</Chip>
                  {candidato.categoria && <Chip>{candidato.categoria}</Chip>}
                </div>
                <p className="text-[13px]">{candidato.sintesis || 'Sin síntesis todavía. Ábrelo en la bandeja para completar la evaluación.'}</p>
              </div>
            )}
          </div>
        </Card>
      </div>
    </div>
  );
}

function Field({ label, value, onChange, disabled }: { label: string; value: string; onChange: (v: string) => void; disabled: boolean }) {
  return (
    <label className="flex flex-col gap-1.5">
      <span className="text-xs font-medium uppercase tracking-wide">{label}</span>
      <textarea disabled={disabled} rows={5} value={value} onChange={(e) => onChange(e.target.value)} className="border border-line rounded-md p-3 text-sm bg-paper" />
    </label>
  );
}
