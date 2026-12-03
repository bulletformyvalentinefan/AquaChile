// Inicio / dashboard (RF10): qué necesita cada rol en esta sesión.
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { apiDashboard } from '../api/dashboard';
import { apiPostulaciones } from '../api/postulaciones';
import { Alert, Button, Card, Chip, Empty, Kpi, LinkButton, PageHeader, capitalizar, toneEstado } from '../components/ui';
import { useSesion } from '../context/SesionContext';
import { fechaCorta } from '../lib/fechas';
import type { ConfirmacionEntrevista, PanelDashboard, Postulacion, Rol } from '../lib/types';
import { useCarga } from '../lib/useCarga';

interface Tarjeta {
  label: string;
  value: number | undefined;
  icon: string;
  to: string;
}

const CONFIRMACION: Record<ConfirmacionEntrevista, { label: string; tone: 'pendiente' | 'proceso' | 'exito' | 'rechazo' }> = {
  pendiente: { label: 'Sin confirmar', tone: 'pendiente' },
  confirmada: { label: 'Confirmada', tone: 'exito' },
  rechazada: { label: 'No puede asistir', tone: 'rechazo' },
  reagendar: { label: 'Pide reagendar', tone: 'proceso' },
};

// Tres tarjetas por rol: solo lo que cambia y se puede accionar.
function tarjetas(panel: PanelDashboard | null, rol: Rol): Tarjeta[] {
  if (rol === 'evaluador') {
    const i = panel?.alcance === 'asignado' ? panel.indicadores : null;
    return [
      { label: 'Evaluaciones pendientes', value: i?.evaluacionesPendientes, icon: 'assignment', to: '/solicitudes?evaluacionPendiente=true' },
      { label: 'Entrevistas hoy', value: i?.entrevistasHoy, icon: 'calendar_today', to: '/solicitudes?entrevista=hoy' },
      { label: 'Confirmaciones pendientes', value: i?.confirmacionesPendientes, icon: 'event_busy', to: '/solicitudes?entrevista=proximos7&confirmacion=pendiente' },
    ];
  }
  if (rol === 'jefatura') {
    const i = panel?.alcance === 'jefatura' ? panel.indicadores : null;
    return [
      { label: 'Esperando revisión', value: i?.requisicionesEnRevision, icon: 'pending_actions', to: '/requisiciones?estado=pendiente' },
      { label: 'Postulaciones nuevas', value: i?.postulacionesNuevas, icon: 'inbox', to: '/requisiciones' },
      { label: 'Publicadas activas', value: i?.publicadas, icon: 'public', to: '/requisiciones?estado=publicada' },
    ];
  }
  const i = panel?.alcance === 'global' ? panel.indicadores : null;
  return [
    { label: 'Nuevas solicitudes hoy', value: i?.nuevasPostulaciones, icon: 'inbox', to: '/postulaciones' },
    { label: 'Sin responsable', value: i?.sinResponsable, icon: 'assignment_late', to: '/solicitudes?sinResponsable=true' },
    { label: 'Entrevistas hoy', value: i?.entrevistasHoy, icon: 'calendar_today', to: '/solicitudes?entrevista=hoy' },
  ];
}

function Atencion({ label, value, to }: { label: string; value: number; to: string }) {
  return (
    <li>
      <Link to={to} className="flex items-center justify-between gap-3 border-b border-line px-4 py-3 text-[13px] transition last:border-0 hover:bg-surface">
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
  if (!cargos.length) return <p className="px-4 pb-4 text-[12px] text-muted">Sin postulaciones nuevas hoy.</p>;
  return (
    <ul className="px-4 pb-4">
      {cargos.map((c) => (
        <li key={c.cargo} className="flex items-center justify-between gap-3 border-b border-line py-2 text-[13px] last:border-0">
          <span>{c.cargo}</span>
          <b className="tabular-nums">{c.total}</b>
        </li>
      ))}
    </ul>
  );
}

// Analista y admin: qué entró hoy y qué está trabado.
function PanelOperacion({ panel, cargando, refresco }: { panel: Extract<PanelDashboard, { alcance: 'global' }> | null; cargando: boolean; refresco: number }) {
  const { datos, cargando: cargandoPosts, error, recargar } = useCarga(
    () => apiPostulaciones.listar('Pendiente', { limit: 5 }),
    [refresco],
  );
  if (cargando || !panel) return <Empty>Cargando…</Empty>;
  const i = panel.indicadores;

  return (
    <div className="flex flex-col gap-4">
      <Card className="p-0">
        <div className="border-b border-line px-4 py-3">
          <h2 className="titulo text-[15px] font-semibold leading-tight tracking-[-0.01em] text-ink">Requiere tu atención</h2>
          <p className="mt-0.5 text-[12px] text-muted">Lo que no debería esperar.</p>
        </div>
        <ul>
          <Atencion label="Solicitudes sin evaluador asignado" value={i.sinResponsable} to="/solicitudes?sinResponsable=true" />
          <Atencion label="Solicitudes estancadas 7+ días" value={i.estancadas} to="/solicitudes?estancadas=true" />
        </ul>
      </Card>

      <Card className="p-0 overflow-x-auto">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-4">
          <div>
            <h2 className="titulo text-[15px] font-semibold leading-tight tracking-[-0.01em] text-ink">Postulaciones pendientes</h2>
            <p className="mt-0.5 text-[12px] text-muted">Las últimas recibidas desde el portal.</p>
          </div>
          <LinkButton to="/postulaciones">Ver bandeja</LinkButton>
        </div>

        {error && (
          <div className="px-5 pt-4">
            <Alert tone="err">
              {error}{' '}
              <Button sm variant="ghost" onClick={() => void recargar()}>Reintentar</Button>
            </Alert>
          </div>
        )}

        {cargandoPosts ? (
          <div className="px-5"><Empty>Cargando…</Empty></div>
        ) : !datos?.length ? (
          <div className="px-5"><Empty>No hay postulaciones pendientes por triar.</Empty></div>
        ) : (
          <table className="w-full text-[13px]">
            <thead className="text-left text-[11px] font-medium text-muted">
              <tr className="border-b border-line">
                <th className="px-4 py-2.5 font-medium">Persona</th>
                <th className="px-4 py-2.5 font-medium">Cargo</th>
                <th className="px-4 py-2.5 font-medium hidden sm:table-cell">Recibida</th>
                <th className="px-4 py-2.5 font-medium text-right">Estado</th>
              </tr>
            </thead>
            <tbody>
              {datos.map((p: Postulacion) => (
                <tr key={p.id} className="border-b border-line last:border-0 transition hover:bg-surface">
                  <td className="px-4 py-3">
                    <LinkButton to="/postulaciones" className="max-w-full !whitespace-normal text-left">{p.nombre}</LinkButton>
                  </td>
                  <td className="px-4 py-3 text-muted">{p.cargo}</td>
                  <td className="px-4 py-3 tabular-nums text-muted hidden sm:table-cell">
                    {fechaCorta(p.creadoEn.slice(0, 10))}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <Chip tone={toneEstado(p.estado)}>{p.estado}</Chip>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>
    </div>
  );
}

function PanelEvaluador({ panel, cargando }: { panel: Extract<PanelDashboard, { alcance: 'asignado' }> | null; cargando: boolean }) {
  if (cargando || !panel) return <Empty>Cargando…</Empty>;
  const i = panel.indicadores;

  return (
    <div className="flex flex-col gap-4">
      {i.estancadas > 0 && (
        <Card className="p-0">
          <ul>
            <Atencion label="Mis casos estancados 7+ días" value={i.estancadas} to="/solicitudes?estancadas=true" />
          </ul>
        </Card>
      )}

      <Card className="p-0 overflow-x-auto">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-4">
          <div>
            <h2 className="titulo text-[15px] font-semibold leading-tight tracking-[-0.01em] text-ink">Mi agenda</h2>
            <p className="mt-0.5 text-[12px] text-muted">Próximas entrevistas asignadas a ti.</p>
          </div>
          <LinkButton to="/planner">Ver Planner</LinkButton>
        </div>

        {!i.agenda.length ? (
          <div className="px-5"><Empty>No tienes entrevistas próximas.</Empty></div>
        ) : (
          <table className="w-full text-[13px]">
            <thead className="text-left text-[11px] font-medium text-muted">
              <tr className="border-b border-line">
                <th className="px-4 py-2.5 font-medium">Cuándo</th>
                <th className="px-4 py-2.5 font-medium">Candidato</th>
                <th className="px-4 py-2.5 font-medium hidden md:table-cell">Cargo</th>
                <th className="px-4 py-2.5 font-medium text-right">Confirmación</th>
              </tr>
            </thead>
            <tbody>
              {i.agenda.map((e) => {
                const confirmacion = CONFIRMACION[e.confirmacion] ?? CONFIRMACION.pendiente;
                return (
                  <tr key={e.id} className="border-b border-line last:border-0 transition hover:bg-surface">
                    <td className="px-4 py-3 tabular-nums text-muted">
                      {fechaCorta(e.fecha)}{e.hora ? ` · ${e.hora}` : ''}
                    </td>
                    <td className="px-4 py-3">
                      <LinkButton to={`/solicitudes/${e.id}`} className="max-w-full !whitespace-normal text-left">{e.candidatoNombre}</LinkButton>
                    </td>
                    <td className="px-4 py-3 text-muted hidden md:table-cell">{e.cargo}</td>
                    <td className="px-4 py-3 text-right">
                      <Chip tone={confirmacion.tone}>{confirmacion.label}</Chip>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </Card>
    </div>
  );
}

// Jefatura: sus requisiciones, sin métricas globales ajenas.
function PanelJefatura({ panel, cargando }: { panel: Extract<PanelDashboard, { alcance: 'jefatura' }> | null; cargando: boolean }) {
  if (cargando || !panel) return <Empty>Cargando…</Empty>;
  const { items } = panel.requisiciones;

  return (
    <div className="flex flex-col gap-4">
      <Card className="p-0 overflow-x-auto">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-4">
          <div>
            <h2 className="titulo text-[15px] font-semibold leading-tight tracking-[-0.01em] text-ink">Mis requisiciones</h2>
            <p className="mt-0.5 text-[12px] text-muted">Tus cargos y las postulaciones nuevas de hoy.</p>
          </div>
          <LinkButton to="/requisiciones">Ver todas</LinkButton>
        </div>
        {!items.length ? (
          <div className="px-5"><Empty>Aún no tienes requisiciones.</Empty></div>
        ) : (
          <table className="w-full text-[13px]">
            <thead className="text-left text-[11px] font-medium text-muted">
              <tr className="border-b border-line">
                <th className="px-4 py-2.5 font-medium">Código</th>
                <th className="px-4 py-2.5 font-medium">Título</th>
                <th className="px-4 py-2.5 font-medium hidden sm:table-cell">Cargo</th>
                <th className="px-4 py-2.5 font-medium">Estado</th>
                <th className="px-4 py-2.5 font-medium text-right hidden sm:table-cell">Nuevas</th>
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
                    <Chip tone={toneEstado(r.estado)}>{capitalizar(r.estado)}</Chip>
                  </td>
                  <td className="px-4 py-3 text-right tabular-nums text-muted hidden sm:table-cell">{r.postulacionesNuevas ?? 0}</td>
                  <td className="px-4 py-3 text-right">
                    <LinkButton to={`/requisiciones/${r.id}`}>Ver</LinkButton>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>

      <Card className="p-0">
        <div className="border-b border-line px-4 py-3">
          <h2 className="titulo text-[15px] font-semibold leading-tight tracking-[-0.01em] text-ink">Cargos con postulaciones nuevas</h2>
          <p className="mt-0.5 text-[12px] text-muted">Top 3 de hoy.</p>
        </div>
        <Cargos cargos={panel.indicadores.cargosNuevos} />
      </Card>
    </div>
  );
}

// Página de inicio: indicadores y lista según el rol.
export function InicioPage() {
  const { usuario } = useSesion();
  const rol = usuario?.rol ?? 'analista';
  const { datos: panel, cargando, error, recargar } = useCarga(() => apiDashboard.obtener(), []);
  const [refresco, setRefresco] = useState(0);
  const tarjetasPanel = tarjetas(panel, rol);
  const sinDatos = Boolean(error) || !panel;
  const valor = (n: number | undefined) => (sinDatos ? '—' : (n ?? '—'));

  const subtitulo =
    rol === 'evaluador'
      ? 'Tus casos, entrevistas y confirmaciones de hoy.'
      : rol === 'jefatura'
        ? 'Tus requisiciones, aprobaciones y postulaciones nuevas.'
        : 'Postulaciones nuevas, solicitudes por asignar y entrevistas de hoy.';

  return (
    <>
      <PageHeader
        title="Panel de control"
        subtitle={subtitulo}
        actions={
          <Button variant="ghost" sm disabled={cargando} onClick={() => { setRefresco((n) => n + 1); void recargar(); }}>
            Actualizar
          </Button>
        }
      />

      {error && (
        <Alert tone="err">
          {error}{' '}
          <Button sm variant="ghost" onClick={() => void recargar()}>Reintentar</Button>
        </Alert>
      )}

      <section
        aria-label="Indicadores"
        aria-busy={cargando}
        className="mb-6 overflow-hidden rounded-xl border border-line bg-line"
      >
        <div className="grid gap-px sm:grid-cols-3">
          {tarjetasPanel.map((k) => (
            <Link key={k.label} to={k.to} className="block">
              <Kpi
                label={k.label}
                icon={k.icon}
                cargando={cargando}
                value={valor(k.value)}
                className="h-full transition hover:bg-surface"
              />
            </Link>
          ))}
        </div>
      </section>

      {!error && (
        rol === 'jefatura' ? (
          <PanelJefatura panel={panel?.alcance === 'jefatura' ? panel : null} cargando={cargando} />
        ) : rol === 'evaluador' ? (
          <PanelEvaluador panel={panel?.alcance === 'asignado' ? panel : null} cargando={cargando} />
        ) : (
          <PanelOperacion panel={panel?.alcance === 'global' ? panel : null} cargando={cargando} refresco={refresco} />
        )
      )}

    </>
  );
}
