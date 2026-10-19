// Inicio: KPIs, categoría (réplica 755) y próximas entrevistas.
import { useNavigate } from 'react-router-dom';
import { Donut } from '../components/charts';
import { Button, Card, Chip, Empty, Kpi } from '../components/ui';
import { METRICAS_755 } from '../lib/constants';
import { useStore } from '../lib/useStore';

export function InicioPage() {
  const { state } = useStore();
  const navigate = useNavigate();
  const L = state.solicitudes;
  const agendadas = L.filter((d) => d.estado === 'Entrevista Agendada').length;
  const proximas = L.filter((d) => d.fechaEntrev).slice(0, 4);

  return (
    <div>
      <div className="flex justify-between items-start gap-4 flex-wrap">
        <div>
          <h2 className="text-2xl font-semibold">Bandeja de evaluación</h2>
          <p className="text-muted text-sm mt-1">{L.length} visibles (demo) · réplica 755 PowerBI · timing 2 días</p>
        </div>
        <div className="flex gap-2">
          <Button variant="ghost" sm onClick={() => navigate('/bandeja')}>Ver bandeja</Button>
          <Button sm onClick={() => navigate('/solicitud/nueva')}>+ Nueva solicitud</Button>
        </div>
      </div>

      <div className="grid gap-4 mt-5" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(150px,1fr))' }}>
        <Kpi label="Visibles" value={L.length} />
        <Kpi label="En Recibida" value={L.filter((x) => x.estado === 'Evaluación Recibida').length} />
        <Kpi label="Agendadas" value={agendadas} />
        <Kpi label="Informe enviado" value={L.filter((x) => x.estado === 'Informe enviado').length} />
        <Kpi label="Timing prom." value="2 días" />
        <Kpi label="Total ref (PB)" value="755" />
      </div>

      {agendadas > 15 && (
        <div className="mt-5 bg-paper border border-line border-l-4 border-l-ink rounded-xl px-4 py-3 flex items-center gap-2.5 text-[13px]">
          <span className="material-symbols-rounded">warning</span>
          <span className="flex-1"><b>Cuello de botella:</b> {agendadas} solicitudes en Entrevista Agendada.</span>
          <Button variant="ghost" sm onClick={() => navigate('/bandeja')}>Ver en bandeja</Button>
        </div>
      )}

      <div className="grid gap-4 mt-5" style={{ gridTemplateColumns: 'minmax(0,1.2fr) minmax(0,.8fr)' }}>
        <Card>
          <div className="flex justify-between items-center mb-4">
            <h3 className="text-base font-semibold">Categoría evaluados</h3>
            <Chip>PowerBI · 755</Chip>
          </div>
          <Donut a={METRICAS_755.recomendado} b={METRICAS_755.conObservaciones} c={METRICAS_755.noRecomendado} total={METRICAS_755.total} />
        </Card>
        <Card>
          <div className="flex justify-between items-center mb-2">
            <h3 className="text-base font-semibold">Próximas entrevistas</h3>
            <Button variant="ghost" sm onClick={() => navigate('/planner')}>Ver Planner</Button>
          </div>
          {proximas.length === 0 && <Empty>Sin entrevistas próximas.</Empty>}
          {proximas.map((d) => (
            <div key={d.id} className="flex gap-3 items-center py-3 border-b border-line last:border-0">
              <Chip solid>{d.fechaEntrev}</Chip>
              <div className="min-w-0">
                <b>{d.nombre}</b>
                <br />
                <span className="text-xs text-muted">{d.cargo} · {d.reclutador}</span>
              </div>
            </div>
          ))}
        </Card>
      </div>
    </div>
  );
}
