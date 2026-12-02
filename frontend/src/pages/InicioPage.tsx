// Inicio / dashboard (RF10): qué necesita cada rol en esta sesión.
import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { apiDashboard } from '../api/dashboard';
import { apiPostulaciones } from '../api/postulaciones';
import { Alert, Button, Chip, Empty, LinkButton, capitalizar, toneEstado } from '../components/ui';
import { useSesion } from '../context/SesionContext';
import { fechaCorta } from '../lib/fechas';
import type { ConfirmacionEntrevista, PanelDashboard, Postulacion, Rol } from '../lib/types';
import { useCarga } from '../lib/useCarga';

interface Tarjeta {
  label: string;
  value: number | undefined;
  icon: string;
  to: string;
  hint?: string;
}

type Metrica = Omit<Tarjeta, 'value'> & { value: string | number | undefined };

const ROL_ETIQUETA: Record<Rol, string> = {
  admin: 'Administración',
  analista: 'Analista',
  evaluador: 'Evaluador',
  jefatura: 'Jefatura',
};

const TITULAR: Record<Rol, string> = {
  admin: 'El proceso de hoy, en una sola vista.',
  analista: 'El proceso de hoy, en una sola vista.',
  evaluador: 'Tus casos de hoy, sin ruido.',
  jefatura: 'Tus vacantes y lo que requiere decisión.',
};

const SUBTITULO: Record<Rol, string> = {
  admin: 'Postulaciones nuevas, solicitudes por asignar y entrevistas de hoy.',
  analista: 'Postulaciones nuevas, solicitudes por asignar y entrevistas de hoy.',
  evaluador: 'Tus casos, entrevistas y confirmaciones de hoy.',
  jefatura: 'Tus requisiciones, aprobaciones y postulaciones nuevas.',
};

const CONFIRMACION: Record<ConfirmacionEntrevista, { label: string; tone: 'pendiente' | 'proceso' | 'exito' | 'rechazo' }> = {
  pendiente: { label: 'Sin confirmar', tone: 'pendiente' },
  confirmada: { label: 'Confirmada', tone: 'exito' },
  rechazada: { label: 'Rechazada', tone: 'rechazo' },
  reagendar: { label: 'Pide reagendar', tone: 'proceso' },
};

function fechaLarga(): string {
  const texto = new Date().toLocaleDateString('es-CL', { weekday: 'long', day: 'numeric', month: 'long' });
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}

// Tres métricas por rol: solo lo que cambia y se puede accionar.
function tarjetas(panel: PanelDashboard | null, rol: Rol): Tarjeta[] {
  if (rol === 'evaluador') {
    const i = panel?.alcance === 'asignado' ? panel.indicadores : null;
    return [
      { label: 'Evaluaciones pendientes', value: i?.evaluacionesPendientes, icon: 'assignment', to: '/solicitudes?evaluacionPendiente=true', hint: 'Casos en proceso sin evaluación completa' },
      { label: 'Entrevistas hoy', value: i?.entrevistasHoy, icon: 'calendar_today', to: '/solicitudes?entrevista=hoy', hint: 'Agenda asignada a ti' },
      { label: 'Confirmaciones pendientes', value: i?.confirmacionesPendientes, icon: 'event_busy', to: '/solicitudes?entrevista=proximos7&confirmacion=pendiente', hint: 'Próximos 7 días' },
    ];
  }
  if (rol === 'jefatura') {
    const i = panel?.alcance === 'jefatura' ? panel.indicadores : null;
    return [
      { label: 'Esperando revisión', value: i?.requisicionesEnRevision, icon: 'pending_actions', to: '/requisiciones?estado=pendiente', hint: 'Requisiciones que necesitan respuesta' },
      { label: 'Postulaciones nuevas', value: i?.postulacionesNuevas, icon: 'inbox', to: '/requisiciones', hint: 'Recibidas hoy en tus cargos' },
      { label: 'Publicadas activas', value: i?.publicadas, icon: 'public', to: '/requisiciones?estado=publicada', hint: 'Visibles en el portal' },
    ];
  }
  const i = panel?.alcance === 'global' ? panel.indicadores : null;
  return [
    { label: 'Nuevas solicitudes hoy', value: i?.nuevasPostulaciones, icon: 'inbox', to: '/postulaciones', hint: 'Postulaciones recibidas desde el portal' },
    { label: 'Sin responsable', value: i?.sinResponsable, icon: 'assignment_late', to: '/solicitudes?sinResponsable=true', hint: 'Aún no tienen evaluador' },
    { label: 'Entrevistas hoy', value: i?.entrevistasHoy, icon: 'calendar_today', to: '/solicitudes?entrevista=hoy', hint: 'Agenda del equipo' },
  ];
}

function Metric({ label, value, icon, to, hint, cargando }: Metrica & { cargando: boolean }) {
  return (
    <Link
      to={to}
      className="group flex flex-col justify-between gap-4 border-b border-paper/10 py-4 transition hover:bg-paper/[.04] sm:border-b-0 sm:border-l sm:border-paper/15 sm:px-5 sm:first:border-l-0 sm:first:pl-0"
    >
      <div className="flex items-start justify-between gap-4">
        <span className="text-[12px] font-medium leading-snug text-ice/70">{label}</span>
        <span className="material-symbols-rounded shrink-0 text-[18px] text-ice/35 transition group-hover:text-salmon" aria-hidden>
          {icon}
        </span>
      </div>
      <div>
        {cargando ? (
          <>
            <span className="block h-9 w-20 bg-paper/10 animate-pulse" aria-hidden />
            <span className="sr-only">Cargando</span>
          </>
        ) : (
          <b className="block text-[36px] font-semibold leading-none tracking-[-0.055em] text-paper tabular-nums">{value ?? '—'}</b>
        )}
        {hint && <p className="mt-2 text-[11px] leading-snug text-ice/45">{hint}</p>}
      </div>
    </Link>
  );
}

function CommandBand({
  rol,
  nombre,
  tarjetas: metricas,
  cargando,
  onRefresh,
}: {
  rol: Rol;
  nombre: string;
  tarjetas: Metrica[];
  cargando: boolean;
  onRefresh: () => void;
}) {
  const primerNombre = nombre.trim().split(/\s+/)[0] ?? '';
  return (
    <section aria-label="Resumen del día" aria-busy={cargando} className="-mx-4 -mt-4 mb-6 overflow-hidden bg-fjord md:-mx-8 md:-mt-8">
      <div className="h-1 bg-salmon" />
      <div className="px-5 py-6 md:px-8 md:py-8">
        <div className="flex flex-wrap items-start justify-between gap-6">
          <div className="min-w-0">
            <h1 className="text-[12px] font-medium text-ice/60">Panel de control</h1>
            <p className="mt-1 text-[12px] text-ice/40">
              {ROL_ETIQUETA[rol]} · Reclutamiento y selección
            </p>
            <p className="mt-4 max-w-[22ch] font-display text-[clamp(2rem,3.8vw,3.35rem)] font-semibold leading-[1.02] tracking-[-0.045em] text-paper">
              {primerNombre ? `Hola, ${primerNombre}. ` : ''}{TITULAR[rol]}
            </p>
            <p className="mt-4 max-w-xl text-[14px] leading-relaxed text-ice/65">{SUBTITULO[rol]}</p>
          </div>
          <div className="flex items-center gap-3">
            <span className="hidden text-[12px] text-ice/50 sm:inline">{fechaLarga()}</span>
            <button
              type="button"
              onClick={onRefresh}
              disabled={cargando}
              className="inline-flex h-9 items-center gap-2 border border-paper/20 px-3 text-[12px] font-medium text-paper transition hover:border-salmon hover:text-salmon disabled:opacity-40"
            >
              <span className="material-symbols-rounded text-[16px]" aria-hidden>refresh</span>
              {cargando ? 'Actualizando…' : 'Actualizar'}
            </button>
          </div>
        </div>

        <div className="mt-8 grid border-t border-paper/15 sm:grid-cols-3">
          {metricas.map((k) => (
            <Metric key={k.label} {...k} cargando={cargando} />
          ))}
        </div>
      </div>
    </section>
  );
}

function Panel({
  title,
  description,
  actions,
  children,
  className = '',
}: {
  title: string;
  description?: string;
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={`border border-line bg-paper ${className}`}>
      <header className="flex flex-wrap items-end justify-between gap-3 border-b border-line px-5 py-4">
        <div className="min-w-0">
          <h2 className="text-[15px] font-semibold leading-tight tracking-[-0.01em] text-ink">{title}</h2>
          {description && <p className="mt-1 text-[12px] leading-relaxed text-muted">{description}</p>}
        </div>
        {actions}
      </header>
      {children}
    </section>
  );
}

function Atencion({ label, value, to }: { label: string; value: number; to: string }) {
  return (
    <li>
      <Link to={to} className="flex items-center justify-between gap-3 border-b border-line px-5 py-3.5 text-[13px] transition last:border-0 hover:bg-surface">
        <span>{label}</span>
        <span className="inline-flex items-center gap-1 font-semibold tabular-nums text-ink">
          {value}
          <span className="material-symbols-rounded text-[16px] text-muted" aria-hidden>chevron_right</span>
        </span>
      </Link>
    </li>
  );
}

function Cargos({ cargos }: { cargos: { cargo: string; total: number }[] }) {
  if (!cargos.length) return <p className="px-5 pb-5 pt-1 text-[12px] text-muted">Sin postulaciones nuevas hoy.</p>;
  const max = Math.max(...cargos.map((c) => c.total), 1);
  return (
    <ul className="px-5 pb-5 pt-1">
      {cargos.map((c) => (
        <li key={c.cargo} className="border-b border-line py-3 last:border-0">
          <div className="flex items-baseline justify-between gap-3 text-[13px]">
            <span>{c.cargo}</span>
            <b className="tabular-nums">{c.total}</b>
          </div>
          <div className="mt-2 h-1 bg-surface" aria-hidden>
            <span className="block h-1 bg-salmon" style={{ width: `${Math.max(8, (c.total / max) * 100)}%` }} />
          </div>
        </li>
      ))}
    </ul>
  );
}

// Analista y admin: qué entró hoy y qué está trabado.
function PanelOperacion({ panel, cargando }: { panel: Extract<PanelDashboard, { alcance: 'global' }> | null; cargando: boolean }) {
  const { datos, cargando: cargandoPosts, error, recargar } = useCarga(
    () => apiPostulaciones.listar('Pendiente', { limit: 5 }),
    [],
  );
  if (cargando || !panel) return <Empty>Cargando…</Empty>;
  const i = panel.indicadores;

  return (
    <div className="grid gap-6 xl:grid-cols-[minmax(0,1.6fr)_minmax(18rem,0.8fr)]">
      <Panel
        title="Postulaciones pendientes"
        description="Las últimas recibidas desde el portal."
        actions={<LinkButton to="/postulaciones">Ver bandeja</LinkButton>}
        className="min-w-0"
      >
        {error && (
          <div className="px-5 pt-4">
            <Alert tone="err">
              {error}{' '}
              <button className="underline" onClick={() => void recargar()}>Reintentar</button>
            </Alert>
          </div>
        )}

        {cargandoPosts ? (
          <div className="px-5"><Empty>Cargando…</Empty></div>
        ) : !datos?.length ? (
          <div className="px-5"><Empty>No hay postulaciones pendientes por triar.</Empty></div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[560px] text-[13px]">
              <thead className="text-left text-[11px] font-medium text-muted">
                <tr className="border-b border-line">
                  <th className="px-5 py-2.5 font-medium">Persona</th>
                  <th className="px-4 py-2.5 font-medium">Cargo</th>
                  <th className="px-4 py-2.5 font-medium hidden sm:table-cell">Recibida</th>
                  <th className="px-5 py-2.5 font-medium text-right">Estado</th>
                </tr>
              </thead>
              <tbody>
                {datos.map((p: Postulacion) => (
                  <tr key={p.id} className="border-b border-line last:border-0 transition hover:bg-surface">
                    <td className="px-5 py-3">
                      <Link to="/postulaciones" className="font-medium hover:underline">{p.nombre}</Link>
                    </td>
                    <td className="px-4 py-3 text-muted">{p.cargo}</td>
                    <td className="px-4 py-3 tabular-nums text-muted hidden sm:table-cell">
                      {fechaCorta(p.creadoEn.slice(0, 10))}
                    </td>
                    <td className="px-5 py-3 text-right">
                      <Chip tone={toneEstado(p.estado)}>{p.estado}</Chip>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>

      <div className="flex flex-col gap-6">
        <Panel title="Requiere tu atención" description="Lo que no debería esperar.">
          <ul>
            <Atencion label="Solicitudes sin evaluador asignado" value={i.sinResponsable} to="/solicitudes?sinResponsable=true" />
            <Atencion label="Solicitudes estancadas 7+ días" value={i.estancadas} to="/solicitudes?estancadas=true" />
          </ul>
        </Panel>
      </div>
    </div>
  );
}

function PanelEvaluador({ panel, cargando }: { panel: Extract<PanelDashboard, { alcance: 'asignado' }> | null; cargando: boolean }) {
  if (cargando || !panel) return <Empty>Cargando…</Empty>;
  const i = panel.indicadores;

  return (
    <div className="grid gap-6 xl:grid-cols-[minmax(0,1.7fr)_minmax(18rem,0.8fr)]">
      <Panel
        title="Mi agenda"
        description="Próximas entrevistas asignadas a ti."
        actions={<LinkButton to="/planner">Ver Planner</LinkButton>}
        className="min-w-0"
      >
        {!i.agenda.length ? (
          <div className="px-5"><Empty>No tienes entrevistas próximas.</Empty></div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[560px] text-[13px]">
              <thead className="text-left text-[11px] font-medium text-muted">
                <tr className="border-b border-line">
                  <th className="px-5 py-2.5 font-medium">Cuándo</th>
                  <th className="px-4 py-2.5 font-medium">Candidato</th>
                  <th className="px-4 py-2.5 font-medium hidden md:table-cell">Cargo</th>
                  <th className="px-5 py-2.5 font-medium text-right">Confirmación</th>
                </tr>
              </thead>
              <tbody>
                {i.agenda.map((e) => {
                  const confirmacion = CONFIRMACION[e.confirmacion] ?? CONFIRMACION.pendiente;
                  return (
                    <tr key={e.id} className="border-b border-line last:border-0 transition hover:bg-surface">
                      <td className="px-5 py-3 tabular-nums text-muted">
                        {fechaCorta(e.fecha)}{e.hora ? ` · ${e.hora}` : ''}
                      </td>
                      <td className="px-4 py-3">
                        <Link to={`/solicitudes/${e.id}`} className="font-medium hover:underline">{e.candidatoNombre}</Link>
                      </td>
                      <td className="px-4 py-3 text-muted hidden md:table-cell">{e.cargo}</td>
                      <td className="px-5 py-3 text-right">
                        <Chip tone={confirmacion.tone}>{confirmacion.label}</Chip>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Panel>

      <div className="flex flex-col gap-6">
        {i.estancadas > 0 ? (
          <Panel title="Atención" description="Casos que llevan una semana sin moverse.">
            <ul>
              <Atencion label="Mis casos estancados 7+ días" value={i.estancadas} to="/solicitudes?estancadas=true" />
            </ul>
          </Panel>
        ) : (
          <Panel title="Sin pendientes críticos" description="Tus casos están al día.">
            <p className="px-5 py-4 text-[13px] leading-relaxed text-muted">
              Cuando una solicitud lleve siete días sin moverse, aparecerá aquí.
            </p>
          </Panel>
        )}
      </div>
    </div>
  );
}

// Jefatura: sus requisiciones, sin métricas globales ajenas.
function PanelJefatura({ panel, cargando }: { panel: Extract<PanelDashboard, { alcance: 'jefatura' }> | null; cargando: boolean }) {
  if (cargando || !panel) return <Empty>Cargando…</Empty>;
  const { items } = panel.requisiciones;

  return (
    <div className="grid gap-6 xl:grid-cols-[minmax(0,1.6fr)_minmax(18rem,0.8fr)]">
      <Panel
        title="Mis requisiciones"
        description="Tus cargos y las postulaciones nuevas de hoy."
        actions={<LinkButton to="/requisiciones">Ver todas</LinkButton>}
        className="min-w-0"
      >
        {!items.length ? (
          <div className="px-5"><Empty>Aún no tienes requisiciones.</Empty></div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[620px] text-[13px]">
              <thead className="text-left text-[11px] font-medium text-muted">
                <tr className="border-b border-line">
                  <th className="px-5 py-2.5 font-medium">Código</th>
                  <th className="px-4 py-2.5 font-medium">Título</th>
                  <th className="px-4 py-2.5 font-medium hidden sm:table-cell">Cargo</th>
                  <th className="px-4 py-2.5 font-medium">Estado</th>
                  <th className="px-4 py-2.5 font-medium text-right hidden sm:table-cell">Nuevas</th>
                  <th className="px-5 py-2.5 font-medium text-right">Detalle</th>
                </tr>
              </thead>
              <tbody>
                {items.map((r) => (
                  <tr key={r.id} className="border-b border-line last:border-0 transition hover:bg-surface">
                    <td className="px-5 py-3 font-mono text-[12px]">{r.codigo}</td>
                    <td className="px-4 py-3 font-medium">{r.titulo}</td>
                    <td className="px-4 py-3 text-muted hidden sm:table-cell">{r.cargo}</td>
                    <td className="px-4 py-3">
                      <Chip tone={toneEstado(r.estado)}>{capitalizar(r.estado)}</Chip>
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums text-muted hidden sm:table-cell">{r.postulacionesNuevas ?? 0}</td>
                    <td className="px-5 py-3 text-right">
                      <LinkButton to={`/requisiciones/${r.id}`}>Ver</LinkButton>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>

      <div className="flex flex-col gap-6">
        <Panel title="Cargos con postulaciones nuevas" description="Top 3 de hoy.">
          <Cargos cargos={panel.indicadores.cargosNuevos} />
        </Panel>
      </div>
    </div>
  );
}

// Página de inicio: indicadores y lista según el rol.
export function InicioPage() {
  const { usuario } = useSesion();
  const rol = usuario?.rol ?? 'analista';
  const { datos: panel, cargando, error, recargar } = useCarga(() => apiDashboard.obtener(), []);
  const tarjetasPanel = tarjetas(panel, rol);
  const sinDatos = Boolean(error) || !panel;
  const valor = (n: number | undefined) => (sinDatos ? '—' : (n ?? '—'));
  const metricas: Metrica[] = tarjetasPanel.map((k) => ({ ...k, value: valor(k.value) }));

  return (
    <>
      <CommandBand
        rol={rol}
        nombre={usuario?.nombre ?? ''}
        tarjetas={metricas}
        cargando={cargando}
        onRefresh={() => void recargar()}
      />

      {error && (
        <Alert tone="err">
          {error}{' '}
          <Button sm variant="ghost" onClick={() => void recargar()}>Reintentar</Button>
        </Alert>
      )}

      {!error && (
        rol === 'jefatura' ? (
          <PanelJefatura panel={panel?.alcance === 'jefatura' ? panel : null} cargando={cargando} />
        ) : rol === 'evaluador' ? (
          <PanelEvaluador panel={panel?.alcance === 'asignado' ? panel : null} cargando={cargando} />
        ) : (
          <PanelOperacion panel={panel?.alcance === 'global' ? panel : null} cargando={cargando} />
        )
      )}
    </>
  );
}
