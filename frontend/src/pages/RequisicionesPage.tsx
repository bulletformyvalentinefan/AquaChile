import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { apiS1 } from '../api/s1';
import { Alert, Button, Card, Chip, Empty, LinkButton, PageHeader, Select, capitalizar, toneEstado } from '../components/ui';
import { puede, useSesion } from '../context/SesionContext';
import { useCarga } from '../lib/useCarga';
import { useMediaQuery } from '../lib/useMediaQuery';
import type { EstadoRequisicion } from '../lib/types';

const ESTADOS: EstadoRequisicion[] = ['borrador', 'pendiente', 'aprobada', 'publicada', 'cerrada', 'cancelada'];

export function RequisicionesPage() {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const estado = (params.get('estado') ?? '') as EstadoRequisicion | '';
  const { usuario } = useSesion();
  const esMovil = useMediaQuery('(max-width: 767px)');
  const { datos, cargando, error, recargar } = useCarga(() => apiS1.requisiciones.listar({ estado }), [estado]);
  const puedeCrear = usuario ? puede(usuario.rol, 'gestionarRequisiciones') : false;

  function filtrar(nuevo: EstadoRequisicion | '') {
    const p = new URLSearchParams(params);
    if (nuevo) p.set('estado', nuevo);
    else p.delete('estado');
    setParams(p, { replace: true });
  }

  return (
    <>
      <PageHeader
        title="Requisiciones"
        subtitle="Vacantes que nacen, se aprueban y se publican antes de recibir postulaciones."
        actions={puedeCrear ? <Button onClick={() => navigate('/requisiciones/nueva')}>Nueva requisición</Button> : undefined}
      />
      {error && <Alert tone="err">{error} <button className="underline" onClick={() => void recargar()}>Reintentar</button></Alert>}
      <Card className="mb-4">
        <div className="flex flex-wrap items-center gap-3">
          <FiltroEstadoRequisicion valor={estado} cambiar={filtrar} />
          <span className="text-[12px] text-muted">{datos ? `${datos.length} requisición${datos.length === 1 ? '' : 'es'}` : 'Cargando…'}</span>
        </div>
      </Card>
      {!error && (
        esMovil ? (
          <div className="space-y-3">
            {cargando ? <Empty>Cargando…</Empty> : !datos?.length ? <Empty>Aún no hay requisiciones.</Empty> : datos.map((r) => (
              <Card key={r.id} className="p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-mono text-[11px] text-muted">{r.codigo}</p>
                    <Link to={`/requisiciones/${r.id}`} className="font-medium text-ink hover:underline">{r.titulo}</Link>
                    <p className="mt-1 text-[12px] text-muted">{r.cargo} · {r.plantaNombre ?? 'Sin planta'}</p>
                  </div>
                  <Chip tone={toneEstado(r.estado)}>{capitalizar(r.estado)}</Chip>
                </div>
                <div className="mt-3 border-t border-line pt-3 text-right text-[12px]">
                  <LinkButton to={`/requisiciones/${r.id}`}>Ver detalle</LinkButton>
                </div>
              </Card>
            ))}
          </div>
        ) : (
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
                <tr key={r.id} className="border-b border-line last:border-0">
                  <td className="px-4 py-3 font-mono text-[12px]">{r.codigo}</td>
                  <td className="px-4 py-3 font-medium">{r.titulo}</td>
                  <td className="px-4 py-3">{r.cargo}</td>
                  <td className="px-4 py-3 text-muted">{r.plantaNombre ?? '—'}</td>
                  <td className="px-4 py-3"><Chip tone={toneEstado(r.estado)}>{capitalizar(r.estado)}</Chip></td>
                  <td className="px-4 py-3 text-right"><LinkButton to={`/requisiciones/${r.id}`}>Ver</LinkButton></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
          </Card>
        )
      )}
    </>
  );
}

export function FiltroEstadoRequisicion({ valor, cambiar }: { valor: EstadoRequisicion | ''; cambiar: (v: EstadoRequisicion | '') => void }) {
  return (
    <Select aria-label="Filtrar requisiciones" value={valor} onChange={(e) => cambiar(e.target.value as EstadoRequisicion | '')} className="!h-9 !w-auto">
      <option value="">Todos los estados</option>
      {ESTADOS.map((e) => <option key={e} value={e}>{capitalizar(e)}</option>)}
    </Select>
  );
}
