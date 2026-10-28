// Planner: Kanban de 4 etapas que reemplaza Microsoft Planner.
import { Link } from 'react-router-dom';
import { Avatar, Button, Card, Empty, PageHeader } from '../components/ui';
import { ESTADOS } from '../lib/constants';
import { useSolicitudes } from '../lib/SolicitudesContext';
import { hoyIso, siguienteEstado } from '../lib/solicitudes';
import type { Solicitud } from '../lib/types';

export function PlannerPage() {
  const { solicitudes, actualizar } = useSolicitudes();

  // El envío del informe exige categoría, así que esa etapa se cierra desde el detalle.
  const avanzar = (s: Solicitud) => {
    const sig = siguienteEstado(s.estado);
    if (!sig || sig === 'Informe enviado') return;
    void actualizar(s.id, { estado: sig, ...(sig === 'Entrevista agendada' && !s.fechaEntrevista ? { fechaEntrevista: hoyIso() } : {}) });
  };

  return (
    <>
      <PageHeader title="Planner" subtitle="Seguimiento por etapa de la evaluación psicolaboral" />
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        {ESTADOS.map((estado) => {
          const tarjetas = solicitudes.filter((s) => s.estado === estado);
          return (
            <section key={estado} aria-label={estado} className="bg-surface border border-line rounded-xl p-3">
              <h2 className="flex justify-between text-[13px] font-semibold px-1 mb-3">
                {estado}
                <span className="text-muted font-normal">{tarjetas.length}</span>
              </h2>
              <div className="flex flex-col gap-2.5">
                {tarjetas.length === 0 && <Empty>Sin tarjetas</Empty>}
                {tarjetas.map((s) => {
                  const sig = siguienteEstado(s.estado);
                  return (
                    <Card key={s.id} className="p-3.5">
                      <Link to={`/solicitud/${s.id}`} className="font-medium hover:underline">
                        {s.candidato}
                      </Link>
                      <p className="text-xs text-muted mt-0.5">
                        {s.cargo} · {s.ubicacion}
                      </p>
                      {s.fechaEntrevista && <p className="text-xs mt-2">Entrevista: {s.fechaEntrevista}</p>}
                      <div className="flex items-center justify-between mt-3">
                        <Avatar name={s.reclutador} size={26} />
                        {sig && sig !== 'Informe enviado' && (
                          <Button sm variant="ghost" onClick={() => avanzar(s)} aria-label={`Mover ${s.candidato} a ${sig}`}>
                            Avanzar →
                          </Button>
                        )}
                        {sig === 'Informe enviado' && (
                          <Link to={`/solicitud/${s.id}`} className="text-xs underline">
                            Registrar informe
                          </Link>
                        )}
                      </div>
                    </Card>
                  );
                })}
              </div>
            </section>
          );
        })}
      </div>
    </>
  );
}
