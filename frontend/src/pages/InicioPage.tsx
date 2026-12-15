// Inicio / dashboard (RF10).
import { Link } from 'react-router-dom';
import { apiDashboard } from '../api/dashboard';
import { apiSolicitudes } from '../api/solicitudes';
import { ReporteFamilias } from '../components/ReporteFamilias';
import { Alert, Card, Empty, EstadoChip, Kpi, PageHeader } from '../components/ui';
import { useCarga } from '../lib/useCarga';

export function InicioPage() {
  const { datos: indicadores, cargando, error, recargar } = useCarga(() => apiDashboard.obtener(), []);
  const { datos: solicitudes, cargando: cargandoSolicitudes, error: errorSolicitudes, recargar: recargarSolicitudes } = useCarga(
    () => apiSolicitudes.listar({ limit: 5 }),
    [],
  );
  const ultimas = solicitudes?.slice(0, 5) ?? [];
  const valor = (n: number | undefined) => (cargando ? '…' : error || !indicadores ? '—' : (n ?? '—'));

  return (
    <>
      <PageHeader title="Inicio" subtitle="Resumen del proceso de evaluación psicolaboral" />

      {error && (
        <Alert tone="err">
          {error}{' '}
          <button className="underline" onClick={() => void recargar()}>
            Reintentar
          </button>
        </Alert>
      )}

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4 mb-6">
        <Kpi label="Candidatos registrados" value={valor(indicadores?.totalCandidatos)} />
        <Kpi label="Solicitudes pendientes" value={valor(indicadores?.pendientes)} />
        <Kpi label="En proceso" value={valor(indicadores?.enProceso)} />
        <Kpi label="Evaluaciones completadas" value={valor(indicadores?.finalizadas)} />
      </div>

      <Card>
        <div className="flex items-center justify-between gap-3 mb-3">
          <h2 className="font-semibold">Últimas solicitudes</h2>
          <Link to="/solicitudes" className="text-[13px] underline">
            Ver todas
          </Link>
        </div>

        {errorSolicitudes && (
          <Alert tone="err">
            {errorSolicitudes}{' '}
            <button className="underline" onClick={() => void recargarSolicitudes()}>
              Reintentar
            </button>
          </Alert>
        )}

        {cargandoSolicitudes ? (
          <Empty>Cargando…</Empty>
        ) : !ultimas.length ? (
          <Empty>Aún no hay solicitudes.</Empty>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-[13px]">
              <thead className="text-left text-xs text-muted uppercase tracking-wide">
                <tr className="border-b border-line">
                  <th className="px-2 py-2 font-medium">Candidato</th>
                  <th className="px-2 py-2 font-medium">Cargo</th>
                  <th className="px-2 py-2 font-medium hidden sm:table-cell">Fecha</th>
                  <th className="px-2 py-2 font-medium">Estado</th>
                </tr>
              </thead>
              <tbody>
                {ultimas.map((s) => (
                  <tr key={s.id} className="border-b border-line last:border-0 hover:bg-surface">
                    <td className="px-2 py-2">
                      <Link to={`/solicitudes/${s.id}`} className="font-medium hover:underline">
                        {s.candidatoNombre}
                      </Link>
                    </td>
                    <td className="px-2 py-2">{s.cargo}</td>
                    <td className="px-2 py-2 hidden sm:table-cell">{s.fechaSolicitud}</td>
                    <td className="px-2 py-2">
                      <EstadoChip estado={s.estado} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
      <div className="mt-6">
        <ReporteFamilias />
      </div>
    </>
  );
}
