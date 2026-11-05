// Planner: tablero de 4 etapas persistido en Supabase.
import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { mensajeError } from '../api/cliente';
import { apiSolicitudes } from '../api/solicitudes';
import { Alert, Button, Chip, Empty, Input, PageHeader, Select } from '../components/ui';
import { FAMILIAS_CARGO } from '../lib/catalogos';
import { aExpedientes, COLUMNAS, type Columna, type Expediente } from '../lib/expedientes';
import { useCarga } from '../lib/useCarga';

export function PlannerPage() {
  const navigate = useNavigate();
  const { datos, cargando, error, recargar } = useCarga(() => apiSolicitudes.listar({ limit: 200 }), []);
  const [q, setQ] = useState('');
  const [familia, setFamilia] = useState('');
  const [responsable, setResponsable] = useState('');
  const [dragId, setDragId] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);
  const [aviso, setAviso] = useState('');
  const [errorAccion, setErrorAccion] = useState('');
  const [pedirFecha, setPedirFecha] = useState<{ id: string; etapa: Columna; nombre: string } | null>(null);
  const [fecha, setFecha] = useState('');

  const expedientes = useMemo(() => aExpedientes(datos ?? []), [datos]);

  const responsables = useMemo(
    () => [...new Set(expedientes.map((e) => e.responsable))].sort(),
    [expedientes],
  );

  const lista = useMemo(
    () =>
      expedientes.filter(
        (e) =>
          (!q || `${e.nombre} ${e.cargo}`.toLowerCase().includes(q.toLowerCase())) &&
          (!familia || e.familia === familia) &&
          (!responsable || e.responsable === responsable),
      ),
    [expedientes, q, familia, responsable],
  );

  async function mover(id: string, etapa: Columna, fechaEntrevista?: string) {
    setGuardando(true);
    setErrorAccion('');
    try {
      await apiSolicitudes.moverPlanner(id, etapa, fechaEntrevista);
      setAviso(`Movida a ${etapa}`);
      await recargar();
    } catch (e) {
      setErrorAccion(mensajeError(e));
    } finally {
      setGuardando(false);
    }
  }

  function soltar(destino: Columna) {
    if (!dragId || guardando) return;
    const expediente = expedientes.find((e) => e.id === dragId);
    setDragId(null);
    if (!expediente || expediente.columna === destino) return;

    // La etapa de entrevista exige fecha; se pide antes de llamar a la API.
    if ((destino === 'Entrevista Agendada' || destino === 'Entrevista Realizada') && !expediente.fechaEntrevista) {
      setFecha(new Date().toISOString().slice(0, 10));
      setPedirFecha({ id: expediente.id, etapa: destino, nombre: expediente.nombre });
      return;
    }
    void mover(expediente.id, destino);
  }

  async function confirmarFecha() {
    if (!pedirFecha || !fecha) return;
    const { id, etapa } = pedirFecha;
    setPedirFecha(null);
    await mover(id, etapa, fecha);
  }

  return (
    <div>
      <PageHeader
        title="Planner"
        subtitle="Arrastra las cards entre columnas para cambiar de etapa."
        actions={
          <Button variant="ghost" sm onClick={() => void recargar()} disabled={guardando}>
            Actualizar
          </Button>
        }
      />

      {aviso && <p role="status" className="text-[13px] text-muted mb-4">{aviso}</p>}
      {(error || errorAccion) && (
        <Alert tone="err">
          {error ?? errorAccion}{' '}
          {error && <button className="underline" onClick={() => void recargar()}>Reintentar</button>}
        </Alert>
      )}

      {pedirFecha && (
        <div className="mb-4 flex flex-wrap items-center gap-2 rounded-xl border border-line bg-surface px-4 py-3 text-[13px]">
          <span>Fecha de entrevista para <b>{pedirFecha.nombre}</b>:</span>
          <Input
            type="date"
            aria-label="Fecha de entrevista"
            value={fecha}
            onChange={(e) => setFecha(e.target.value)}
            className="!h-9 !w-auto"
          />
          <Button sm disabled={!fecha || guardando} onClick={() => void confirmarFecha()}>Guardar</Button>
          <Button sm variant="ghost" disabled={guardando} onClick={() => setPedirFecha(null)}>Cancelar</Button>
        </div>
      )}

      <div className="flex gap-2 flex-wrap mb-4">
        <Input
          aria-label="Buscar"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Buscar…"
          className="!h-9 !w-auto"
        />
        <Select aria-label="Filtrar por familia" value={familia} onChange={(e) => setFamilia(e.target.value)} className="!h-9 !w-auto">
          <option value="">Todas las familias</option>
          {FAMILIAS_CARGO.map((x) => <option key={x}>{x}</option>)}
        </Select>
        <Select aria-label="Filtrar por responsable" value={responsable} onChange={(e) => setResponsable(e.target.value)} className="!h-9 !w-auto">
          <option value="">Todos los responsables</option>
          {responsables.map((x) => <option key={x}>{x}</option>)}
        </Select>
      </div>

      {cargando ? (
        <Empty>Cargando…</Empty>
      ) : (
        <div className="grid gap-5 overflow-x-auto pb-3" style={{ gridTemplateColumns: 'repeat(4,minmax(280px,1fr))' }}>
          {COLUMNAS.map((est) => {
            const items = lista.filter((x) => x.columna === est);
            return (
              <div
                key={est}
                onDragOver={(e) => e.preventDefault()}
                onDrop={() => soltar(est)}
                className="rounded-xl min-h-[140px]"
              >
                <div className="text-[10px] tracking-[.12em] text-muted font-semibold uppercase flex items-center gap-2 mb-1">
                  {est}
                  <span className="text-[11px] font-medium bg-surface border border-line rounded-full px-2 py-0.5 text-ink normal-case tracking-normal">
                    {items.length}
                  </span>
                </div>
                <button
                  type="button"
                  className="text-[13px] font-medium py-2 flex gap-1.5 items-center hover:bg-surface rounded-lg w-full"
                  onClick={() => navigate('/solicitudes/nueva')}
                >
                  + Agregar tarea
                </button>
                <div className="space-y-2 mt-1">
                  {items.length === 0 && <Empty>Vacía.</Empty>}
                  {items.map((e) => (
                    <TaskCard
                      key={e.id}
                      e={e}
                      done={est === 'Informe enviado'}
                      onDragStart={() => setDragId(e.id)}
                      onClick={() => navigate(`/solicitudes/${e.id}`)}
                    />
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

function TaskCard({
  e,
  done,
  onDragStart,
  onClick,
}: {
  e: Expediente;
  done: boolean;
  onDragStart: () => void;
  onClick: () => void;
}) {
  return (
    <div
      draggable
      onDragStart={onDragStart}
      onClick={onClick}
      className={`bg-paper border border-line rounded p-2.5 flex gap-2.5 cursor-grab active:cursor-grabbing hover:bg-surface shadow-sm border-l-[3px] ${done ? 'opacity-80 border-l-muted' : 'border-l-ink'}`}
    >
      <span
        className={`rounded-full border-[1.5px] border-ink flex-shrink-0 mt-0.5 grid place-items-center ${done ? 'bg-ink text-paper' : ''}`}
        style={{ width: 18, height: 18 }}
      >
        {done && <span className="material-symbols-rounded text-[12px]">check</span>}
      </span>
      <div className="flex-1 min-w-0">
        <div className={`text-sm font-semibold ${done ? 'line-through text-muted font-normal' : ''}`}>{e.nombre}</div>
        <div className="text-xs text-muted mt-1 flex items-center gap-1.5">
          <span className="material-symbols-rounded text-[14px]">work</span>{e.cargo}
        </div>
        {e.fechaEntrevista && (
          <div className="text-xs text-muted mt-1 flex items-center gap-1.5">
            <span className="material-symbols-rounded text-[14px]">event</span>{e.fechaEntrevista}
          </div>
        )}
        <div className="flex items-center gap-1.5 mt-2">
          {e.categoria ? (
            <Chip solid className="!h-6 !text-[11px]">{e.categoria}</Chip>
          ) : (
            <Chip className="!h-6 !text-[11px]">{e.familia}</Chip>
          )}
        </div>
      </div>
    </div>
  );
}
