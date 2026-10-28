// Métricas calculadas desde las solicitudes (reemplaza el PowerBI).
import { Barras, Donut } from '../components/charts';
import { Card, Kpi, PageHeader } from '../components/ui';
import { useSolicitudes } from '../lib/SolicitudesContext';
import { calcularMetricas } from '../lib/solicitudes';

export function MetricasPage() {
  const { solicitudes } = useSolicitudes();
  const m = calcularMetricas(solicitudes);
  const evaluados = m.porEstado['Informe enviado'];

  return (
    <>
      <PageHeader title="Métricas" subtitle="Indicadores calculados en vivo desde las solicitudes" />
      <div className="grid gap-4 grid-cols-2 lg:grid-cols-4 mb-4">
        <Kpi label="Solicitudes" value={m.total} />
        <Kpi label="Evaluados (informe enviado)" value={evaluados} />
        <Kpi label="En proceso" value={m.total - evaluados} />
        <Kpi label="Timing promedio" value={m.timingPromedio === null ? '—' : `${m.timingPromedio.toFixed(1)} días`} />
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <h2 className="font-semibold mb-2">Categoría del evaluado</h2>
          <Donut
            segmentos={[
              { label: 'Recomendado', valor: m.porCategoria['Recomendado'], color: '#211F1D' },
              { label: 'Con observaciones', valor: m.porCategoria['Recomendado con observaciones'], color: '#716E68' },
              { label: 'No recomendado', valor: m.porCategoria['No recomendado'], color: '#D8D5CE' },
            ]}
          />
        </Card>
        <Card>
          <h2 className="font-semibold mb-2">Por familia de cargo</h2>
          <p className="text-xs text-muted">
            <i className="inline-block w-2.5 h-2.5 rounded-sm mr-1 bg-ink" /> Externos ·{' '}
            <i className="inline-block w-2.5 h-2.5 rounded-sm mr-1 bg-muted2" /> Internos
          </p>
          <Barras items={m.porFamilia.map((f) => ({ label: f.familia, externos: f.externos, internos: f.internos }))} />
        </Card>
      </div>
    </>
  );
}
