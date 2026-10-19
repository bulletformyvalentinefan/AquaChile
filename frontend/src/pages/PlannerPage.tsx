// Planner interno: 4 columnas espejo de estados, drag & drop (ERS RF-SEG-01,
// DEV-05). Cada movimiento es una transición en el servidor con la matriz por
// rol; la tarjeta solo cambia de columna si el servidor la acepta. Este
// tablero es interno: la integración con Microsoft Planner sigue pendiente.
import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { DetalleDrawer } from '../components/DetalleDrawer';
import { EstadoCarga } from '../components/EstadoCarga';
import { useToast } from '../components/useToast';
import { Alert, Chip, Empty } from '../components/ui';
import { ESTADOS_FLUJO } from '../lib/constants';
import { textoError } from '../lib/acciones';
import { fechaHoraLegible, filtrarSolicitudes, puedeMover } from '../lib/logic';
import { puede } from '../lib/permisos';
import { useAcciones, useStore } from '../lib/useStore';
import type { EstadoFlujo, Solicitud } from '../lib/types';

export function PlannerPage() {
  const { state, usuario } = useStore();
  const acciones = useAcciones();
  const toast = useToast();
  const navigate = useNavigate();
  const [q, setQ] = useState('');
  const [familia, setFamilia] = useState('');
  const [reclutador, setReclutador] = useState('');
  const [dragId, setDragId] = useState<string | null>(null);
  const [moviendo, setMoviendo] = useState<string | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const [error, setError] = useState('');
  const mueve = puede(usuario, 'solicitud:transicionar');

  const lista = useMemo(
    () => filtrarSolicitudes(state.solicitudes, { q, familia, estado: '', reclutador, categoria: '' }),
    [state.solicitudes, q, familia, reclutador],
  );

  async function drop(destino: EstadoFlujo) {
    const d = state.solicitudes.find((s) => s.id === dragId);
    setDragId(null);
    if (!d || d.estado === destino || moviendo) return;
    const regla = puedeMover(usuario.rol, d.estado, destino);
    if (!regla.ok) {
      setError(regla.error ?? 'Movimiento no permitido.');
      return;
    }
    setMoviendo(d.id);
    setError('');
    try {
      await acciones.transicionar(d, destino);
      toast(`${d.nombre} → ${destino}`);
    } catch (err) {
      setError(`${d.nombre}: ${textoError(err)}`);
    } finally {
      setMoviendo(null);
    }
  }

  return (
    <div>
      <div className="flex justify-between items-end gap-3 flex-wrap mb-4">
        <div>
          <h2 className="text-2xl font-semibold">Planner</h2>
          <p className="text-muted text-sm mt-1">
            {mueve ? 'Arrastra las tarjetas un paso a la vez. El informe se envía al aprobarlo desde el detalle.' : 'Vista de solo lectura para tu rol.'}
          </p>
        </div>
        <Chip>Tablero interno · integración con Microsoft Planner pendiente</Chip>
      </div>

      {error && <Alert tone="err">{error}</Alert>}

      <div className="flex gap-2 flex-wrap mb-4">
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar…" aria-label="Buscar en el Planner" className="border border-line rounded-md h-9 px-3 text-sm" />
        <select value={familia} onChange={(e) => setFamilia(e.target.value)} aria-label="Familia" className="border border-line rounded-md h-9 px-2 text-sm">
          <option value="">Todas las familias</option>
          {state.catalogos.familias.map((x) => <option key={x}>{x}</option>)}
        </select>
        <select value={reclutador} onChange={(e) => setReclutador(e.target.value)} aria-label="Reclutador" className="border border-line rounded-md h-9 px-2 text-sm">
          <option value="">Todos los reclutadores</option>
          {state.catalogos.reclutadores.map((x) => <option key={x}>{x}</option>)}
        </select>
      </div>

      <EstadoCarga>
        <div className="grid gap-5 overflow-x-auto pb-3" style={{ gridTemplateColumns: 'repeat(4,minmax(280px,1fr))' }}>
          {ESTADOS_FLUJO.map((est) => {
            const items = lista.filter((x) => x.estado === est);
            return (
              <div key={est} onDragOver={(e) => mueve && e.preventDefault()} onDrop={() => void drop(est)} className="rounded-xl min-h-[140px]">
                <div className="text-[10px] tracking-[.12em] text-muted font-semibold uppercase flex items-center gap-2 mb-1">
                  {est}
                  <span className="text-[11px] font-medium bg-surface border border-line rounded-full px-2 py-0.5 text-ink normal-case tracking-normal">{items.length}</span>
                </div>
                {est === 'Evaluación Recibida' && puede(usuario, 'solicitud:crear') && (
                  <button className="text-[13px] font-medium py-2 flex gap-1.5 items-center hover:bg-surface rounded-lg w-full" onClick={() => navigate('/solicitud/nueva')}>
                    + Nueva solicitud
                  </button>
                )}
                <div className="space-y-2 mt-1">
                  {items.length === 0 && <Empty>Vacía.</Empty>}
                  {items.map((d) => (
                    <TaskCard key={d.id} d={d} arrastrable={mueve && moviendo !== d.id} onDragStart={() => setDragId(d.id)} onClick={() => setOpenId(d.id)} done={est === 'Informe enviado'} />
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </EstadoCarga>

      {openId !== null && <DetalleDrawer id={openId} onClose={() => setOpenId(null)} />}
    </div>
  );
}

function TaskCard({ d, arrastrable, onDragStart, onClick, done }: { d: Solicitud; arrastrable: boolean; onDragStart: () => void; onClick: () => void; done: boolean }) {
  return (
    <div
      draggable={arrastrable}
      onDragStart={onDragStart}
      onClick={onClick}
      className={`bg-paper border border-line rounded p-2.5 flex gap-2.5 hover:bg-surface shadow-sm border-l-[3px] ${arrastrable ? 'cursor-grab active:cursor-grabbing' : 'cursor-pointer'} ${done ? 'opacity-80 border-l-muted' : 'border-l-ink'}`}
    >
      <span className={`rounded-full border-[1.5px] border-ink flex-shrink-0 mt-0.5 grid place-items-center ${done ? 'bg-ink text-paper' : ''}`} style={{ width: 18, height: 18 }}>
        {done && <span className="material-symbols-rounded text-[12px]">check</span>}
      </span>
      <div className="flex-1 min-w-0">
        <div className={`text-sm font-semibold ${done ? 'line-through text-muted font-normal' : ''}`}>{d.nombre}</div>
        <div className="text-xs text-muted mt-1 flex items-center gap-1.5">
          <span className="material-symbols-rounded text-[14px]">work</span>{d.cargo}
        </div>
        {d.fechaEntrev && (
          <div className="text-xs text-muted mt-1 flex items-center gap-1.5">
            <span className="material-symbols-rounded text-[14px]">event</span>{fechaHoraLegible(d.fechaEntrev)}
          </div>
        )}
        <div className="flex items-center gap-1.5 mt-2">
          {d.categoria ? <Chip solid className="!h-6 !text-[11px]">{d.categoria}</Chip> : <Chip className="!h-6 !text-[11px]">{d.familia}</Chip>}
        </div>
      </div>
    </div>
  );
}
