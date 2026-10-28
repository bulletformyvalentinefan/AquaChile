import { Link, useNavigate } from 'react-router-dom';
import { Alert, Button, Card, EstadoChip, Kpi, PageHeader } from '../components/ui';
import { ESTADOS } from '../lib/constants';
import { useSolicitudes } from '../lib/SolicitudesContext';
import { calcularMetricas } from '../lib/solicitudes';

export function InicioPage() {
  const navigate = useNavigate();
  const { solicitudes, error, recargar } = useSolicitudes();
  const m = calcularMetricas(solicitudes);
  const recientes = solicitudes.slice(0, 5);

  return (
    <>
      <PageHeader
        title="Inicio"
        subtitle="Evaluación psicolaboral · Reclutamiento y Selección"
        actions={<Button onClick={() => navigate('/solicitud/nueva')}>+ Nueva solicitud</Button>}
      />
      {error && (
        <Alert tone="err">
          {error}{' '}
          <button className="underline" onClick={() => void recargar()}>
            Reintentar
          </button>
        </Alert>
      )}
      <div className="grid gap-4 grid-cols-2 lg:grid-cols-4 mb-6">
        {ESTADOS.map((e) => (
          <Kpi key={e} label={e} value={m.porEstado[e]} />
        ))}
      </div>
      <Card>
        <div className="flex justify-between items-center mb-3">
          <h2 className="font-semibold">Últimas solicitudes</h2>
          <Link to="/bandeja" className="text-[13px] underline">
            Ver todas
          </Link>
        </div>
        <ul className="divide-y divide-line">
          {recientes.map((s) => (
            <li key={s.id} className="py-2.5 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <Link to={`/solicitud/${s.id}`} className="font-medium hover:underline">
                  {s.candidato}
                </Link>
                <p className="text-xs text-muted truncate">
                  {s.cargo} · {s.reclutador}
                </p>
              </div>
              <EstadoChip estado={s.estado} />
            </li>
          ))}
        </ul>
      </Card>
    </>
  );
}
