import { Link, useNavigate } from 'react-router-dom';
import { apiS1 } from '../api/s1';
import { Alert, Button, Card, Chip, Empty, PageHeader, Select } from '../components/ui';
import { useSesion } from '../context/SesionContext';
import { useCarga } from '../lib/useCarga';
import type { EstadoRequisicion } from '../lib/types';

const ESTADOS: EstadoRequisicion[] = ['borrador', 'pendiente', 'aprobada', 'publicada', 'cerrada', 'cancelada'];

export function RequisicionesPage() {
  const navigate = useNavigate();
  const { usuario } = useSesion();
  const { datos, cargando, error, recargar } = useCarga(() => apiS1.requisiciones.listar(), []);
  const puedeCrear = usuario?.rol === 'admin' || usuario?.rol === 'analista' || usuario?.rol === 'jefatura';

  return (
    <>
      <PageHeader
        title="Requisiciones"
        subtitle="Vacantes que nacen, se aprueban y se publican antes de recibir postulaciones."
        actions={puedeCrear ? <Button onClick={() => navigate('/requisiciones/nueva')}>Nueva requisición</Button> : undefined}
      />
      {error && <Alert tone="err">{error} <button className="underline" onClick={() => void recargar()}>Reintentar</button></Alert>}
      <Card className="p-0 overflow-x-auto">
        {cargando ? <Empty>Cargando…</Empty> : !datos?.length ? <Empty>Aún no hay requisiciones.</Empty> : (
          <table className="w-full text-[13px]">
            <thead className="text-left text-[11px] font-medium text-muted">
              <tr className="border-b border-line">
                <th className="px-4 py-3">Código</th>
                <th className="px-4 py-3">Título</th>
                <th className="px-4 py-3">Cargo</th>
                <th className="px-4 py-3">Planta</th>
                <th className="px-4 py-3">Estado</th>
                <th className="px-4 py-3 text-right">Detalle</th>
              </tr>
            </thead>
            <tbody>
              {datos.map((r) => (
                <tr key={r.id} className="border-b border-line last:border-0 hover:bg-surface">
                  <td className="px-4 py-3 font-mono text-[12px]">{r.codigo}</td>
                  <td className="px-4 py-3 font-medium">{r.titulo}</td>
                  <td className="px-4 py-3">{r.cargo}</td>
                  <td className="px-4 py-3 text-muted">{r.plantaNombre ?? '—'}</td>
                  <td className="px-4 py-3"><Chip tone={r.estado === 'publicada' ? 'mint' : r.estado === 'cancelada' ? 'peach' : 'neutral'}>{r.estado}</Chip></td>
                  <td className="px-4 py-3 text-right"><Link className="underline" to={`/requisiciones/${r.id}`}>Ver</Link></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>
    </>
  );
}

export function FiltroEstadoRequisicion({ valor, cambiar }: { valor: EstadoRequisicion | ''; cambiar: (v: EstadoRequisicion | '') => void }) {
  return (
    <Select aria-label="Filtrar requisiciones" value={valor} onChange={(e) => cambiar(e.target.value as EstadoRequisicion | '')} className="!h-9 !w-auto">
      <option value="">Todos los estados</option>
      {ESTADOS.map((e) => <option key={e} value={e}>{e}</option>)}
    </Select>
  );
}
