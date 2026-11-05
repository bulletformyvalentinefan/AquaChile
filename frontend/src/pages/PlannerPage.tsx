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
  const [sobre, setSobre] = useState<Columna | null>(null);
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
        subtitle="Arrastra las tarjetas entre columnas para cambiar la etapa de cada solicitud."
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
        <div className="grid items-stretch gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {COLUMNAS.map((est) => {
            const items = lista.filter((x) => x.columna === est);
            const activa = sobre === est;
            return (
              <div
                key={est}
                onDragOver={(e) => {
                  e.preventDefault();
                  if (!activa) setSobre(est);
                }}
                onDragLeave={() => {
                  if (activa) setSobre(null);
                }}
                onDrop={() => {
                  setSobre(null);
                  soltar(est);
                }}
                className={`min-w-0 rounded-xl min-h-[140px] px-2 py-2 ring-1 transition ${
                  activa ? 'bg-surface ring-ink' : 'ring-transparent'
                }`}
              >
                <div className="mb-1 flex items-center gap-2 text-[13px] font-semibold text-ink">
                  {est}
                  <span className="rounded-full border border-line bg-surface px-2 py-0.5 text-[11px] font-medium text-ink tabular-nums">
                    {items.length}
                  </span>
                  {activa && <span className="ml-auto text-[11px] font-medium text-muted">Soltar aquí</span>}
                </div>
                <button
                  type="button"
                  className="flex w-full items-center gap-1.5 rounded-lg py-2 text-[13px] font-medium text-ink transition hover:bg-surface"
                  onClick={() => navigate('/solicitudes/nueva')}
                >
                  + Agregar Tarea
                </button>
                <div className="mt-1 space-y-2">
                  {items.length === 0 && <Empty>Sin Tareas</Empty>}
                  {items.map((e) => (
                    <TaskCard
                      key={e.id}
                      e={e}
                      done={est === 'Informe enviado'}
                      arrastrando={dragId === e.id}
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
  arrastrando,
  onDragStart,
  onClick,
}: {
  e: Expediente;
  done: boolean;
  arrastrando: boolean;
  onDragStart: () => void;
  onClick: () => void;
}) {
  return (
    <div
      draggable
      onDragStart={onDragStart}
      onClick={onClick}
      className={`flex cursor-grab gap-2.5 rounded-lg border border-l-[3px] bg-paper p-2.5 transition active:cursor-grabbing hover:bg-surface ${
        arrastrando ? 'opacity-50 shadow-none' : 'shadow-sm'
      } ${done ? 'border-line border-l-muted opacity-80' : 'border-line border-l-ink'}`}
    >
      <span
        className={`mt-0.5 grid flex-shrink-0 place-items-center rounded-full border-[1.5px] border-ink ${done ? 'bg-ink text-paper' : ''}`}
        style={{ width: 18, height: 18 }}
      >
        {done && <span className="material-symbols-rounded text-[12px]">check</span>}
      </span>
      <div className="min-w-0 flex-1">
        <div className={`text-sm font-semibold break-words ${done ? 'line-through text-muted font-normal' : ''}`}>{e.nombre}</div>
        <div className="mt-1 flex items-center gap-1.5 text-xs text-muted">
          <span className="material-symbols-rounded shrink-0 text-[14px]">work</span>
          <span className="min-w-0 break-words">{e.cargo}</span>
        </div>
        {e.fechaEntrevista && (
          <div className="mt-1 flex items-center gap-1.5 text-xs tabular-nums text-muted">
            <span className="material-symbols-rounded shrink-0 text-[14px]">event</span>
            <span>{e.fechaEntrevista}</span>
          </div>
        )}
        <div className="mt-2 flex items-center gap-1.5">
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
