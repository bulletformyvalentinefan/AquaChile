// Inicio / dashboard (RF10) con alcance según el rol.
import { Link } from 'react-router-dom';
import { apiDashboard } from '../api/dashboard';
import { apiSolicitudes } from '../api/solicitudes';
import { Avatar, Alert, Button, Card, Chip, Empty, EstadoChip, Kpi, PageHeader, toneEstado } from '../components/ui';
import { useSesion } from '../context/SesionContext';
import { fechaCorta } from '../lib/fechas';
import type { PanelDashboard, Rol } from '../lib/types';
import { useCarga } from '../lib/useCarga';

interface Tarjeta {
  label: string;
  value: number | string | undefined;
  icon: string;
  to?: string;
}

function tarjetas(panel: PanelDashboard | null, rol: Rol): Tarjeta[] {
  if (rol === 'evaluador') {
    const i = panel?.alcance === 'asignado' ? panel.indicadores : null;
    return [
      { label: 'Mis Solicitudes Asignadas', value: i?.asignadas, icon: 'assignment', to: '/solicitudes' },
      { label: 'En Proceso', value: i?.enProceso, icon: 'pending_actions', to: '/solicitudes?estado=En%20proceso' },
      { label: 'Entrevistas Esta Semana', value: i?.entrevistasSemana, icon: 'calendar_month', to: '/planner' },
      { label: 'Evaluaciones Completadas', value: i?.evaluacionesCompletadas, icon: 'task_alt', to: '/solicitudes?estado=Finalizada' },
    ];
  }
  if (rol === 'jefatura') {
    const r = panel?.alcance === 'jefatura' ? panel.requisiciones : null;
    return [
      { label: 'Total', value: r?.total, icon: 'work' },
      { label: 'En Revisión', value: r?.enRevision, icon: 'pending_actions' },
      { label: 'Publicadas', value: r?.publicadas, icon: 'public' },
      { label: 'Cerradas', value: r?.cerradas, icon: 'task_alt' },
    ];
  }
  const i = panel?.alcance === 'global' ? panel.indicadores : null;
  return [
    { label: 'Candidatos Registrados', value: i?.totalCandidatos, icon: 'group', to: '/candidatos' },
    { label: 'Solicitudes Pendientes', value: i?.pendientes, icon: 'hourglass_top', to: '/solicitudes?estado=Pendiente' },
    { label: 'Solicitudes En Proceso', value: i?.enProceso, icon: 'pending_actions', to: '/solicitudes?estado=En%20proceso' },
    { label: 'Evaluaciones Completadas', value: i?.finalizadas, icon: 'task_alt', to: '/solicitudes?estado=Finalizada' },
    { label: 'Postulaciones Por Triar', value: i?.postulacionesPendientes, icon: 'inbox', to: '/postulaciones' },
    { label: 'Solicitudes Sin Responsable', value: i?.sinResponsable, icon: 'assignment_late', to: '/solicitudes?sinResponsable=true' },
    { label: 'Solicitudes Estancadas', value: i?.estancadas, icon: 'schedule', to: '/solicitudes?estancadas=true' },
    { label: 'Contratados', value: i?.contratados, icon: 'how_to_reg' },
    { label: 'Rechazados', value: i?.rechazados, icon: 'person_remove' },
    { label: 'Sin Resultado', value: i?.sinResultado, icon: 'help' },
    { label: 'Días Promedio De Cierre', value: i ? i.tiempoPromedioCierreDias : undefined, icon: 'timer' },
    { label: 'Días A Contratación', value: i ? i.tiempoPromedioContratacionDias : undefined, icon: 'event_available' },
    { label: 'Días Promedio En Etapa', value: i ? i.tiempoPromedioEtapaDias : undefined, icon: 'hourglass_bottom' },
  ];
}

// Página de inicio: indicadores y lista según el alcance del rol.
export function InicioPage() {
  const { usuario } = useSesion();
  const { datos: panel, cargando, error, recargar } = useCarga(() => apiDashboard.obtener(), []);
  const alcance = panel?.alcance ?? null;
  const { datos: solicitudes, cargando: cargandoSolicitudes, error: errorSolicitudes, recargar: recargarSolicitudes } = useCarga(
    () => (alcance && alcance !== 'jefatura' ? apiSolicitudes.listar({ limit: 5 }) : Promise.resolve([])),
    [alcance],
  );
  const ultimas = solicitudes?.slice(0, 5) ?? [];
  const tarjetasPanel = tarjetas(panel, usuario?.rol ?? 'analista');
  const sinDatos = Boolean(error) || !panel;
  const valor = (n: number | string | undefined) => (sinDatos ? '—' : (n ?? '—'));

  const subtitulo = alcance === 'asignado'
    ? 'Tus solicitudes asignadas, entrevistas y evaluaciones.'
    : alcance === 'jefatura'
      ? 'Tus requisiciones y el resumen general del proceso.'
      : 'Resumen del proceso de evaluación psicolaboral: candidatos, solicitudes y evaluaciones registradas.';

  return (
    <>
      <PageHeader
        title="Panel De Control"
        subtitle={subtitulo}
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
        aria-label="Indicadores"
        aria-busy={cargando || cargandoSolicitudes}
        className="mb-6 overflow-hidden rounded-xl border border-line bg-line"
      >
        <div className={`grid grid-cols-1 gap-px min-[360px]:grid-cols-2 ${tarjetasPanel.length % 3 === 0 ? 'xl:grid-cols-3' : 'xl:grid-cols-4'}`}>
          {tarjetasPanel.map((k, indice) => {
            const tarjeta = (
              <Kpi
                label={k.label}
                icon={k.icon}
                cargando={cargando}
                value={valor(k.value)}
                className={k.to ? 'h-full transition hover:bg-surface' : undefined}
              />
            );
            const impar = tarjetasPanel.length % 2 === 1 && indice === tarjetasPanel.length - 1;
            const clases = impar ? 'min-[360px]:col-span-2 xl:col-span-1' : '';
            return k.to
              ? <Link key={k.label} to={k.to} className={`block ${clases}`}>{tarjeta}</Link>
              : <div key={k.label} className={clases}>{tarjeta}</div>;
          })}
        </div>
      </section>

      {!error && (usuario?.rol === 'jefatura' ? (
        panel?.alcance === 'jefatura' ? <PanelJefatura panel={panel} cargando={cargando} /> : <Empty>Cargando…</Empty>
      ) : (
        <section className="overflow-hidden rounded-xl border border-line bg-paper">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-4">
            <h2 className="titulo text-[15px] font-semibold leading-tight tracking-[-0.01em] text-ink">
              {alcance === 'asignado' ? 'Mis Solicitudes' : 'Últimas Solicitudes'}
            </h2>
            {alcance === 'global' && (
              <Link to="/solicitudes" className="text-[13px] font-medium underline underline-offset-4 hover:text-ink">
                Ver Todas
              </Link>
            )}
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
              <Empty>{alcance === 'asignado' ? 'No tienes solicitudes asignadas.' : 'Aún no hay solicitudes.'}</Empty>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-[13px]">
                <thead className="text-left text-[11px] font-medium text-muted">
                  <tr className="border-b border-line">
                    <th className="px-4 py-2.5 font-medium">Candidato</th>
                    <th className="px-4 py-2.5 font-medium">Cargo</th>
                    <th className="px-4 py-2.5 font-medium hidden md:table-cell">Responsable</th>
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
                      <td className="px-4 py-3 text-muted hidden md:table-cell">{s.responsableNombre ?? 'Sin asignar'}</td>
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
      ))}

      {!error && alcance === 'jefatura' && usuario && (
        <p className="mt-4 text-[12px] text-muted">
          Solo lectura. Los candidatos de otras áreas no son visibles para tu rol.
        </p>
      )}
    </>
  );
}

// Mis requisiciones + métricas globales anónimas para jefatura.
function PanelJefatura({ panel, cargando }: { panel: Extract<PanelDashboard, { alcance: 'jefatura' }> | null; cargando: boolean }) {
  if (cargando || !panel) return <Empty>Cargando…</Empty>;
  const { items } = panel.requisiciones;
  return (
    <div className="flex flex-col gap-4">
      <Card className="p-0 overflow-x-auto">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-4">
          <h2 className="titulo text-[15px] font-semibold leading-tight tracking-[-0.01em] text-ink">Mis Requisiciones</h2>
          <Link to="/requisiciones" className="text-[13px] font-medium underline underline-offset-4 hover:text-ink">
            Ver Todas
          </Link>
        </div>
        {!items.length ? (
          <div className="px-5">
            <Empty>Aún no tienes requisiciones.</Empty>
          </div>
        ) : (
          <table className="w-full text-[13px]">
            <thead className="text-left text-[11px] font-medium text-muted">
              <tr className="border-b border-line">
                <th className="px-4 py-2.5 font-medium">Código</th>
                <th className="px-4 py-2.5 font-medium">Título</th>
                <th className="px-4 py-2.5 font-medium hidden sm:table-cell">Cargo</th>
                <th className="px-4 py-2.5 font-medium">Estado</th>
                <th className="px-4 py-2.5 font-medium text-right">Detalle</th>
              </tr>
            </thead>
            <tbody>
              {items.map((r) => (
                <tr key={r.id} className="border-b border-line last:border-0 transition hover:bg-surface">
                  <td className="px-4 py-3 font-mono text-[12px]">{r.codigo}</td>
                  <td className="px-4 py-3 font-medium">{r.titulo}</td>
                  <td className="px-4 py-3 text-muted hidden sm:table-cell">{r.cargo}</td>
                  <td className="px-4 py-3">
                    <Chip tone={toneEstado(r.estado)}>{r.estado}</Chip>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <Link className="underline" to={`/requisiciones/${r.id}`}>Ver</Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>

      <Card>
        <h2 className="titulo text-[15px] font-semibold leading-tight tracking-[-0.01em] text-ink">Resumen General</h2>
        <p className="mt-1 text-[12px] text-muted">Conteos anónimos de toda la operación.</p>
        <dl className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-4">
          {[
            ['Candidatos', panel.indicadores.totalCandidatos],
            ['Pendientes', panel.indicadores.pendientes],
            ['En proceso', panel.indicadores.enProceso],
            ['Completadas', panel.indicadores.finalizadas],
          ].map(([label, value]) => (
            <div key={String(label)}>
              <dt className="text-[11px] font-medium uppercase tracking-[0.08em] text-muted">{label}</dt>
              <dd className="mt-1 text-[24px] font-semibold leading-none tabular-nums text-ink">{value}</dd>
            </div>
          ))}
        </dl>
      </Card>
    </div>
  );
}
