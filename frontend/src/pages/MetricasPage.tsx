// Métricas réplica PowerBI (ERS RF-MET-01): donut, barras, reclutador, tendencia, gauge.
import { Bars, Donut, TrendChart } from '../components/charts';
import { Card } from '../components/ui';
import { ESTADOS_FLUJO, FAMILIAS_14, METRICAS_755, RECLUTADORES_5 } from '../lib/constants';
import { useStore } from '../lib/useStore';
import { usaFixtures } from '../lib/api';
import { MetricasReales } from '../components/metricas/MetricasReales';

export function MetricasPage() {
  return usaFixtures ? <MetricasDemo /> : <MetricasReales />;
}

function MetricasDemo() {
  const { state } = useStore();

  const porFamilia = FAMILIAS_14.map((fam) => {
    const ext = state.solicitudes.filter((d) => d.familia === fam && d.origen === 'EXTERNO').length;
    const int = state.solicitudes.filter((d) => d.familia === fam && d.origen === 'INTERNO').length;
    return { label: fam, ext, int };
  }).filter((x) => x.ext + x.int > 0);

  const porReclutador = RECLUTADORES_5.map((r) => ({
    r,
    n: state.solicitudes.filter((d) => d.reclutador === r).length,
  })).sort((a, b) => b.n - a.n);
  const maxR = Math.max(...porReclutador.map((x) => x.n), 1);

  const MM = METRICAS_755.meses;
  const VV = METRICAS_755.mensuales;
  const VE = VV.map((v) => Math.round(v * 0.65));
  const VI = VV.map((v, i) => v - VE[i]);

  return (
    <div>
      <h2 className="text-2xl font-semibold">Métricas</h2>
      <p className="text-muted text-sm mt-1 mb-5">Demo · datos simulados: 755 evaluados · mar–ago 2026 · timing promedio 2 días solicitud → envío. Tendencia y reparto externo/interno ilustrativos.</p>

      <div className="grid gap-4" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(280px,1fr))' }}>
        <Card>
          <h3 className="text-base font-semibold">Categoría</h3>
          <Donut a={METRICAS_755.recomendado} b={METRICAS_755.conObservaciones} c={METRICAS_755.noRecomendado} />
        </Card>
        <Card>
          <h3 className="text-base font-semibold">Embudo del flujo</h3>
          <Funnel />
        </Card>
        <Card>
          <h3 className="text-base font-semibold">Timing promedio</h3>
          <div className="text-[42px] font-bold">2<span className="text-[15px] text-muted"> días</span></div>
          <div className="h-3 bg-line rounded-full overflow-hidden my-2.5">
            <div className="w-1/2 bg-ink rounded-full h-full" />
          </div>
          <span className="text-xs text-muted">solicitud → envío · escala 0–4</span>
        </Card>
      </div>

      <Card className="mt-4">
        <div className="flex justify-between items-baseline flex-wrap gap-2">
          <h3 className="text-base font-semibold">Tendencia mensual mar–ago 2026</h3>
          <span className="text-xs text-muted">
            <span className="inline-block w-4 h-0.5 bg-ink align-middle" /> externa &nbsp;
            <span className="inline-block w-4 h-0.5 bg-muted2 align-middle" /> interna
          </span>
        </div>
        <TrendChart />
      </Card>

      <Card className="mt-4">
        <h3 className="text-base font-semibold">Por familia de cargo</h3>
        <p className="text-muted text-sm mb-1.5">Externa en negro, interna en gris.</p>
        <Bars items={porFamilia} />
      </Card>

      <div className="grid gap-4 mt-4" style={{ gridTemplateColumns: 'minmax(0,1.2fr) minmax(0,.8fr)' }}>
        <Card>
          <h3 className="text-base font-semibold mb-2">Por reclutador</h3>
          <table className="w-full text-[13px]">
            <thead>
              <tr>
                <th className="text-left text-[10px] uppercase tracking-wider text-muted py-2">Reclutador</th>
                <th className="text-right text-[10px] uppercase tracking-wider text-muted py-2">Evaluaciones</th>
                <th className="text-left text-[10px] uppercase tracking-wider text-muted py-2 w-2/5">Carga</th>
              </tr>
            </thead>
            <tbody>
              {porReclutador.map((x) => (
                <tr key={x.r} className="border-t border-line">
                  <td className="py-2">{x.r}</td>
                  <td className="py-2 text-right"><b>{x.n}</b></td>
                  <td className="py-2">
                    <div className="h-1.5 bg-line rounded-full overflow-hidden">
                      <div className="bg-ink h-full" style={{ width: `${(x.n / maxR) * 100}%` }} />
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
        <Card>
          <h3 className="text-base font-semibold mb-2">Por mes (detalle)</h3>
          <table className="w-full text-[13px]">
            <thead>
              <tr>
                <th className="text-left text-[10px] uppercase tracking-wider text-muted py-2">Mes</th>
                <th className="text-right text-[10px] uppercase tracking-wider text-muted py-2">Ext</th>
                <th className="text-right text-[10px] uppercase tracking-wider text-muted py-2">Int</th>
                <th className="text-right text-[10px] uppercase tracking-wider text-muted py-2">Total</th>
              </tr>
            </thead>
            <tbody>
              {MM.map((m, i) => (
                <tr key={m} className="border-t border-line">
                  <td className="py-2">{m}</td>
                  <td className="py-2 text-right">{VE[i]}</td>
                  <td className="py-2 text-right">{VI[i]}</td>
                  <td className="py-2 text-right"><b>{VV[i]}</b></td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      </div>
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
