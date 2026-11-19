// Inicio / dashboard (RF10).
import { Link } from 'react-router-dom';
import { apiDashboard } from '../api/dashboard';
import { apiSolicitudes } from '../api/solicitudes';
import { Avatar, Alert, Button, Empty, EstadoChip, Kpi, PageHeader } from '../components/ui';
import { fechaCorta } from '../lib/fechas';
import { useCarga } from '../lib/useCarga';

const INDICADORES = [
  { clave: 'totalCandidatos', label: 'Candidatos Registrados', icon: 'group' },
  { clave: 'pendientes', label: 'Solicitudes Pendientes', icon: 'hourglass_top' },
  { clave: 'enProceso', label: 'Solicitudes En Proceso', icon: 'pending_actions' },
  { clave: 'finalizadas', label: 'Evaluaciones Completadas', icon: 'task_alt' },
] as const;

// Página de inicio: muestra los indicadores del proceso y las últimas solicitudes.
export function InicioPage() {
  const { datos: indicadores, cargando, error, recargar } = useCarga(() => apiDashboard.obtener(), []);
  const {
    datos: solicitudes,
    cargando: cargandoSolicitudes,
    error: errorSolicitudes,
    recargar: recargarSolicitudes,
  } = useCarga(() => apiSolicitudes.listar({ limit: 5, orden: 'creado' }), []);
  const ultimas = solicitudes?.slice(0, 5) ?? [];
  const sinDatos = Boolean(error) || !indicadores;
  // Devuelve el valor del indicador, o un guion si la carga falló.
  const valor = (n: number | undefined) => (sinDatos ? '—' : (n ?? '—'));

  return (
    <>
      <PageHeader
        title="Panel De Control"
        subtitle="Resumen del proceso de evaluación psicolaboral: candidatos, solicitudes y evaluaciones registradas."
        actions={
          <Button
            variant="ghost"
            sm
            disabled={cargando || cargandoSolicitudes}
            onClick={() => {
              void recargar();
              void recargarSolicitudes();
            }}
          >
            Actualizar
          </Button>
        }
      />

      {error && (
        <Alert tone="err">
          {error}{' '}
          <button className="underline" onClick={() => void recargar()}>
            Reintentar
          </button>
        </Alert>
      )}

      <section
        aria-label="Indicadores del proceso"
        aria-busy={cargando || cargandoSolicitudes}
        className="mb-6 overflow-hidden rounded-xl border border-line bg-line"
      >
        <div className="grid gap-px sm:grid-cols-2 xl:grid-cols-4">
          {INDICADORES.map((k) => (
            <Kpi key={k.clave} label={k.label} icon={k.icon} cargando={cargando} value={valor(indicadores?.[k.clave])} />
          ))}
        </div>
      </section>

      <section className="overflow-hidden rounded-xl border border-line bg-paper">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-4">
          <h2 className="titulo text-[15px] font-semibold leading-tight tracking-[-0.01em] text-ink">Últimas Solicitudes</h2>
          <Link
            to="/solicitudes"
            className="text-[13px] font-medium underline underline-offset-4 hover:text-ink"
          >
            Ver Todas
          </Link>
        </div>

        {errorSolicitudes && (
          <div className="px-5 pt-4">
            <Alert tone="err">
              {errorSolicitudes}{' '}
              <button className="underline" onClick={() => void recargarSolicitudes()}>
                Reintentar
              </button>
            </Alert>
          </div>
        )}

        {cargandoSolicitudes ? (
          <div className="px-5">
            <Empty>Cargando…</Empty>
          </div>
        ) : !ultimas.length ? (
          <div className="px-5">
            <Empty>Aún no hay solicitudes.</Empty>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-[13px]">
              <thead className="text-left text-[11px] font-medium text-muted">
                <tr className="border-b border-line">
                  <th className="px-4 py-2.5 font-medium">Candidato</th>
                  <th className="px-4 py-2.5 font-medium">Cargo</th>
                  <th className="px-4 py-2.5 font-medium hidden sm:table-cell">Fecha</th>
                  <th className="px-4 py-2.5 font-medium text-right">Estado</th>
                </tr>
              </thead>
              <tbody>
                {ultimas.map((s) => (
                  <tr key={s.id} className="border-b border-line last:border-0 transition hover:bg-surface">
                    <td className="px-4 py-3">
                      <Link to={`/solicitudes/${s.id}`} className="flex items-center gap-3 font-medium hover:underline">
                        <Avatar name={s.candidatoNombre} size={30} />
                        <span>{s.candidatoNombre}</span>
                      </Link>
                    </td>
                    <td className="px-4 py-3 text-muted">{s.cargo}</td>
                    <td className="px-4 py-3 tabular-nums text-muted hidden sm:table-cell">{fechaCorta(s.fechaSolicitud)}</td>
                    <td className="px-4 py-3">
                      <span className="flex justify-end">
                        <EstadoChip estado={s.estado} />
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  );
}
