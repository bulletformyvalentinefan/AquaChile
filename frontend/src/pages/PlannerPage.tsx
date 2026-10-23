// Planner: 4 columnas espejo de estados, drag & drop (ERS RF-SEG-01).
import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { DetalleDrawer } from '../components/DetalleDrawer';
import { useToast } from '../components/useToast';
import { Button, Chip, Empty, Field, Input, Select } from '../components/ui';
import { ESTADOS_FLUJO, FAMILIAS_14, RECLUTADORES_5 } from '../lib/constants';
import { canEdit, filtrarSolicitudes } from '../lib/logic';
import { usaFixtures } from '../lib/api';
import { useStore } from '../lib/useStore';
import type { Solicitud } from '../lib/types';

export function PlannerPage() {
  const { state, dispatch } = useStore();
  const toast = useToast();
  const navigate = useNavigate();
  const [q, setQ] = useState('');
  const [familia, setFamilia] = useState('');
  const [reclutador, setReclutador] = useState('');
  const [dragId, setDragId] = useState<string | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const editable = usaFixtures && canEdit(state.rol);

  const lista = useMemo(
    () => filtrarSolicitudes(state.solicitudes, { q, familia, estado: '', reclutador, categoria: '' }),
    [state.solicitudes, q, familia, reclutador],
  );

  function drop(destino: string) {
    if (!editable) { setDragId(null); return; }
    if (dragId === null) return;
    const d = state.solicitudes.find((s) => s.id === dragId);
    if (!d || d.estado === destino) { setDragId(null); return; }
    dispatch({ type: 'MOVED_PLANNER', id: dragId, destino });
    toast(`Demo: movimiento simulado a ${destino}`);
    setDragId(null);
  }

  return (
    <div>
      <div className="flex justify-between items-end gap-3 flex-wrap mb-4">
        <div>
          <h2 className="text-2xl font-semibold">Planner</h2>
          <p className="text-muted text-sm mt-1">{!usaFixtures ? 'Solo lectura: cambios de estado pendientes de integración de escritura.' : editable ? 'Demo: arrastra las cards para simular cambios de estado, sin sincronización real.' : 'Solo lectura para este rol. Demo sin sincronización real.'}</p>
        </div>
        <Button variant="ghost" sm onClick={() => toast(usaFixtures ? 'Demo simulada: no se sincroniza con Planner.' : 'Integración con Planner pendiente; no se sincronizó.')}>Sincronizar con Planner</Button>
      </div>

      <div className="flex gap-3 flex-wrap items-end mb-4" role="search" aria-label="Filtros del Planner">
        <Field label="Buscar candidato o cargo"><Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar…" className="!h-9" /></Field>
        <Field label="Familia de cargo"><Select value={familia} onChange={(e) => setFamilia(e.target.value)} className="!h-9">
          <option value="">Todas las familias</option>
          {FAMILIAS_14.map((x) => <option key={x}>{x}</option>)}
        </Select></Field>
        <Field label="Reclutador"><Select value={reclutador} onChange={(e) => setReclutador(e.target.value)} className="!h-9">
          <option value="">Todos los reclutadores</option>
          {RECLUTADORES_5.map((x) => <option key={x}>{x}</option>)}
        </Select></Field>
      </div>

      <div className="grid gap-5 overflow-x-auto pb-3" style={{ gridTemplateColumns: 'repeat(4,minmax(280px,1fr))' }}>
        {ESTADOS_FLUJO.map((est) => {
          const items = lista.filter((x) => x.estado === est);
          return (
            <div key={est}
              onDragOver={(e) => e.preventDefault()}
              onDrop={() => drop(est)}
              className="rounded-xl min-h-[140px]"
            >
              <div className="text-[10px] tracking-[.12em] text-muted font-semibold uppercase flex items-center gap-2 mb-1">
                {est}
                <span className="text-[11px] font-medium bg-surface border border-line rounded-full px-2 py-0.5 text-ink normal-case tracking-normal">{items.length}</span>
              </div>
              <button disabled={!editable} className="text-[13px] font-medium py-2 flex gap-1.5 items-center hover:bg-surface rounded-lg w-full" onClick={() => { if (editable) navigate('/solicitud/nueva'); }}>
                + Agregar tarea
              </button>
              <div className="space-y-2 mt-1">
                {items.length === 0 && <Empty>Vacía.</Empty>}
                {items.map((d) => (
                  <TaskCard key={d.id} d={d} draggable={editable} onDragStart={() => { if (editable) setDragId(d.id); }} onClick={() => setOpenId(d.id)} done={est === 'Informe enviado'} />
                ))}
              </div>
            </div>
          );
        })}
      </div>

      {openId !== null && <DetalleDrawer id={openId} onClose={() => setOpenId(null)} />}
    </div>
  );
}

function TaskCard({ d, draggable, onDragStart, onClick, done }: { d: Solicitud; draggable: boolean; onDragStart: () => void; onClick: () => void; done: boolean }) {
  return (
    <div
      role="button"
      tabIndex={0}
      aria-label={`Ver detalle de ${d.nombre}`}
      draggable={draggable}
      onDragStart={onDragStart}
      onClick={onClick}
      onKeyDown={(event) => {
        // Espacio no debe desplazar la pagina cuando abre una tarjeta.
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          if (!event.repeat) onClick();
        }
      }}
      className={`bg-paper border border-line rounded p-2.5 flex gap-2.5 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink hover:bg-surface shadow-sm border-l-[3px] ${draggable ? 'cursor-grab active:cursor-grabbing' : ''} ${done ? 'opacity-80 border-l-muted' : 'border-l-ink'}`}
    >
      <span className={`w-4.5 h-4.5 rounded-full border-[1.5px] border-ink flex-shrink-0 mt-0.5 grid place-items-center ${done ? 'bg-ink text-paper' : ''}`} style={{ width: 18, height: 18 }}>
        {done && <span className="material-symbols-rounded text-[12px]">check</span>}
      </span>
      <div className="flex-1 min-w-0">
        <div className={`text-sm font-semibold ${done ? 'line-through text-muted font-normal' : ''}`}>{d.nombre}</div>
        <div className="text-xs text-muted mt-1 flex items-center gap-1.5">
          <span className="material-symbols-rounded text-[14px]">work</span>{d.cargo}
        </div>
        {d.fechaEntrev && (
          <div className="text-xs text-muted mt-1 flex items-center gap-1.5">
            <span className="material-symbols-rounded text-[14px]">event</span>{d.fechaEntrev}
          </div>
        )}
        <div className="flex items-center gap-1.5 mt-2">
          {d.categoria ? <Chip solid className="!h-6 !text-[11px]">{d.categoria}</Chip> : <Chip className="!h-6 !text-[11px]">{d.familia}</Chip>}
        </div>
      </div>
    </div>
  );
}
