// Métricas (ERS RF-MET-01, DEV-07): donut, embudo, timing, tendencia, familia
// y reclutador calculados por el servidor sobre los datos reales. Sin cifras
// fijas: con cero registros se muestran ceros, no la réplica 755.
import { Bars, Donut, TrendChart } from '../components/charts';
import { Alert, Button, Card, Empty } from '../components/ui';
import { ESTADOS_FLUJO } from '../lib/constants';
import { cantidadCategoria, mesLegible } from '../lib/logic';
import { useCarga } from '../lib/useCarga';
import { useAcciones, useStore } from '../lib/useStore';

export function MetricasPage() {
  const { api, state } = useStore();
  const acciones = useAcciones();
  // La clave cambia con los datos: el dashboard se recalcula al modificarlos.
  const clave = `metricas:${state.solicitudes.length}:${state.solicitudes.reduce((n, s) => n + s.version, 0)}`;
  const { datos: metricas, error, recargar } = useCarga(clave, () => acciones.leer(() => api.fetchMetricas()));

  if (error) {
    return (
      <div>
        <h2 className="text-2xl font-semibold mb-4">Métricas</h2>
        <Alert tone="err">No se pudieron cargar las métricas: {error}</Alert>
        <Button onClick={recargar}>Reintentar</Button>
      </div>
    );
  }
  if (!metricas) return <p className="text-muted text-sm" role="status">Cargando métricas…</p>;

  const familias = new Map<string, { label: string; ext: number; int: number }>();
  for (const fila of metricas.por_familia_origen) {
    const item = familias.get(fila.familia) ?? { label: fila.familia, ext: 0, int: 0 };
    if (fila.origen === 'INTERNO') item.int += fila.cantidad;
    else item.ext += fila.cantidad;
    familias.set(fila.familia, item);
  }
  const maxR = Math.max(...metricas.por_reclutador.map((x) => x.cantidad), 1);
  const timing = metricas.timing_promedio_dias;

  return (
    <div>
      <h2 className="text-2xl font-semibold">Métricas</h2>
      <p className="text-muted text-sm mt-1 mb-5">
        {metricas.total} solicitudes · timing promedio {timing === null ? 'sin informes enviados' : `${timing.toFixed(1)} días`} de solicitud a envío.
      </p>

      {metricas.total === 0 && <Alert tone="info">Aún no hay solicitudes registradas: las métricas se llenarán con la operación.</Alert>}

      <div className="grid gap-4" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(280px,1fr))' }}>
        <Card>
          <h3 className="text-base font-semibold">Categoría</h3>
          <Donut
            a={cantidadCategoria(metricas, 'Recomendado')}
            b={cantidadCategoria(metricas, 'Recomendado con observaciones')}
            c={cantidadCategoria(metricas, 'No recomendado')}
          />
          <p className="text-xs text-muted">Sin categoría aún: {cantidadCategoria(metricas, 'Sin categoría')}</p>
        </Card>
        <Card>
          <h3 className="text-base font-semibold">Embudo del flujo</h3>
          <Funnel />
        </Card>
        <Card>
          <h3 className="text-base font-semibold">Timing promedio</h3>
          <div className="text-[42px] font-bold">
            {timing === null ? '—' : timing.toFixed(1)}
            <span className="text-[15px] text-muted"> días</span>
          </div>
          <div className="h-3 bg-line rounded-full overflow-hidden my-2.5">
            <div className="bg-ink rounded-full h-full" style={{ width: `${timing === null ? 0 : Math.min(100, (timing / 4) * 100)}%` }} />
          </div>
          <span className="text-xs text-muted">solicitud → envío · escala 0–4</span>
        </Card>
      </div>

      <Card className="mt-4">
        <h3 className="text-base font-semibold">Tendencia mensual</h3>
        {metricas.por_mes.length === 0 ? <Empty>Sin datos.</Empty> : <TrendChart puntos={metricas.por_mes.map((p) => ({ etiqueta: mesLegible(p.mes), valor: p.cantidad }))} />}
      </Card>

      <Card className="mt-4">
        <h3 className="text-base font-semibold">Por familia de cargo</h3>
        <p className="text-muted text-sm mb-1.5">Externa en negro, interna en gris.</p>
        {familias.size === 0 ? <Empty>Sin datos.</Empty> : <Bars items={[...familias.values()]} />}
      </Card>

      <Card className="mt-4">
        <h3 className="text-base font-semibold mb-2">Por reclutador</h3>
        {metricas.por_reclutador.length === 0 && <Empty>Sin datos.</Empty>}
        <table className="w-full text-[13px]">
          <tbody>
            {metricas.por_reclutador.map((x) => (
              <tr key={x.reclutador} className="border-t border-line">
                <td className="py-2">{x.reclutador}</td>
                <td className="py-2 text-right"><b>{x.cantidad}</b></td>
                <td className="py-2 w-2/5">
                  <div className="h-1.5 bg-line rounded-full overflow-hidden">
                    <div className="bg-ink h-full" style={{ width: `${(x.cantidad / maxR) * 100}%` }} />
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
    </div>
  );
}

function Funnel() {
  const { state } = useStore();
  const counts = ESTADOS_FLUJO.map((e) => state.solicitudes.filter((d) => d.estado === e).length);
  const mx = Math.max(...counts, 1);
  const short = ['Recibida', 'Agendada', 'Realizada', 'Informe'];
  return (
    <div className="mt-2">
      {counts.map((c, i) => (
        <div key={i} className="flex items-center gap-2.5 my-1.5">
          <div className="h-3 rounded bg-ink" style={{ width: `${Math.max((c / mx) * 100, 6)}%` }} />
          <div className="text-xs">
            <b>{c}</b> {short[i]}
            {i < 3 && c > 0 && <span className="text-muted"> → {Math.round(((counts[i + 1] || 0) / c) * 100)}%</span>}
          </div>
        </div>
      ))}
    </div>
  );
}
