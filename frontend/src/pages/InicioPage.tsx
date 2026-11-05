// Inicio / dashboard (RF10).
import { Link } from 'react-router-dom';
import { apiDashboard } from '../api/dashboard';
import { apiSolicitudes } from '../api/solicitudes';
import { Avatar, Alert, Button, Empty, EstadoChip, Kpi, PageHeader } from '../components/ui';
import { puede, useSesion } from '../context/SesionContext';
import { fechaCorta } from '../lib/fechas';
import { useCarga } from '../lib/useCarga';

const INDICADORES = [
  { clave: 'totalCandidatos', label: 'Candidatos Registrados', icon: 'group' },
  { clave: 'pendientes', label: 'Solicitudes Pendientes', icon: 'hourglass_top' },
  { clave: 'enProceso', label: 'Solicitudes En Proceso', icon: 'pending_actions' },
  { clave: 'finalizadas', label: 'Evaluaciones Completadas', icon: 'task_alt' },
] as const;

export function InicioPage() {
  const { usuario } = useSesion();
  const rol = usuario?.rol ?? 'jefatura';
  const { datos: indicadores, cargando, error, recargar } = useCarga(() => apiDashboard.obtener(), []);
  const {
    datos: solicitudes,
    cargando: cargandoSolicitudes,
    error: errorSolicitudes,
    recargar: recargarSolicitudes,
  } = useCarga(() => apiSolicitudes.listar({ limit: 5 }), []);
  const ultimas = solicitudes?.slice(0, 5) ?? [];
  const sinDatos = Boolean(error) || !indicadores;
  const valor = (n: number | undefined) => (sinDatos ? '—' : (n ?? '—'));

  const accesos = [
    ...(puede(rol, 'crearSolicitud')
      ? [{ to: '/solicitudes/nueva', label: 'Nueva Solicitud', icon: 'note_add', desc: 'Registrar una solicitud de evaluación' }]
      : []),
    ...(puede(rol, 'crearCandidato')
      ? [{ to: '/candidatos/nuevo', label: 'Registrar Candidato', icon: 'person_add', desc: 'Crear la ficha de una persona' }]
      : []),
    ...(puede(rol, 'revisarPostulaciones')
      ? [{ to: '/postulaciones', label: 'Postulaciones', icon: 'inbox', desc: 'Revisar la bandeja pública' }]
      : []),
    { to: '/planner', label: 'Planner', icon: 'dashboard', desc: 'Etapas del proceso en tarjetas' },
    { to: '/archivos', label: 'Archivos', icon: 'folder', desc: 'Carpetas y documentos por solicitud' },
  ];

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

      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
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

        <section className="overflow-hidden rounded-xl border border-line bg-paper">
          <div className="border-b border-line px-5 py-4">
            <h2 className="titulo text-[15px] font-semibold leading-tight tracking-[-0.01em] text-ink">Accesos Rápidos</h2>
            <p className="mt-1 text-[12px] text-muted">Entradas directas a las secciones del panel.</p>
          </div>
          <ul className="flex flex-col gap-px bg-line">
            {accesos.map((a) => (
              <li key={a.to}>
                <Link
                  to={a.to}
                  className="flex items-start gap-3 bg-paper px-5 py-3.5 transition hover:bg-surface"
                >
                  <span className="material-symbols-rounded mt-0.5 text-[20px] text-muted2" aria-hidden>
                    {a.icon}
                  </span>
                  <span className="min-w-0">
                    <span className="block text-[13px] font-semibold text-ink">{a.label}</span>
                    <span className="mt-0.5 block text-[12px] leading-snug text-muted">{a.desc}</span>
                  </span>
                  <span className="material-symbols-rounded ml-auto mt-0.5 text-[18px] text-muted2" aria-hidden>
                    chevron_right
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </>
  );
}
