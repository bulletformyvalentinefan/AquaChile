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
