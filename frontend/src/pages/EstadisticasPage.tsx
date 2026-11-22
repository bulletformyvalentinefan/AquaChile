// Estadísticas del proceso: agregados de solicitudes, evaluaciones y portal.
import { useMemo, type ReactNode } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { apiEstadisticas } from '../api/estadisticas';
import { Alert, Button, Card, CardTitle, Empty, Kpi, PageHeader } from '../components/ui';
import type { Conteo } from '../lib/types';
import { useCarga } from '../lib/useCarga';

const C = {
  ink: '#000000',
  bark: '#6a6965',
  line: '#e4e1da',
  paper: '#fcf9ee',
  pendiente: 'var(--color-pendiente)',
  proceso: 'var(--color-proceso)',
  exito: 'var(--color-exito)',
  rechazo: 'var(--color-rechazo)',
};

const TOOLTIP = {
  contentStyle: {
    background: C.paper,
    border: '1px solid #bcbab2',
    borderRadius: 10,
    fontSize: 12,
    color: C.ink,
    boxShadow: '0 8px 24px rgba(0,0,0,0.08)',
  },
  labelStyle: { color: C.bark, fontSize: 11, marginBottom: 4 },
  // Recharts colorea el texto con el color de la serie; en las pastel se pierde.
  itemStyle: { color: C.ink, fontSize: 12 },
  separatorStyle: { color: C.line },
  cursor: { fill: 'rgba(0,0,0,0.04)' },
};

const COLOR_ESTADO: Record<string, string> = {
  Pendiente: C.pendiente,
  Aceptada: C.exito,
  Rechazada: C.rechazo,
};

const COLOR_RESULTADO: Record<string, string> = {
  Recomendado: C.exito,
  'Recomendado con observaciones': C.pendiente,
  'No recomendado': C.rechazo,
};

const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];

// Convierte una fecha "YYYY-MM" en la abreviatura del mes.
function mesCorto(mes: string): string {
  const [, m] = mes.split('-');
  const i = Number(m) - 1;
  return MESES[i] ?? mes;
}

// Envoltorio de altura fija para que los gráficos de Recharts se adapten al ancho.
function Grafico({ alto, children }: { alto: number; children: ReactNode }) {
  return (
    <div className="w-full" style={{ height: alto }} aria-hidden>
      <ResponsiveContainer width="100%" height="100%">
        {children}
      </ResponsiveContainer>
    </div>
  );
}

// Lista de colores con su etiqueta y valor bajo un gráfico.
function Leyenda({ items }: { items: { color: string; label: string; valor?: number }[] }) {
  return (
    <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5 text-[11px] text-muted">
      {items.map((i) => (
        <li key={i.label} className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full" style={{ background: i.color }} aria-hidden />
          {i.label}
          {i.valor !== undefined && <b className="font-semibold text-ink tabular-nums">{i.valor}</b>}
        </li>
      ))}
    </ul>
  );
}

// Suma los totales de una lista de conteos.
function totalDe(lista: Conteo[]): number {
  return lista.reduce((t, x) => t + x.total, 0);
}

// Página de estadísticas: indicadores, gráficos y tablas del proceso de selección.
export function EstadisticasPage() {
  const { datos, cargando, error, recargar } = useCarga(() => apiEstadisticas.obtener(), []);

  const meses = useMemo(
    () => (datos?.porMes ?? []).map((p) => ({ ...p, etiqueta: mesCorto(p.mes) })),
    [datos],
  );

  const maxCargo = Math.max(1, ...(datos?.cargos.map((c) => c.total) ?? [1]));
  const totalPostulaciones = datos ? datos.resumen.postulacionesPendientes + datos.resumen.postulacionesAceptadas + datos.resumen.postulacionesRechazadas : 0;
  const tasa = datos && datos.resumen.evaluacionesCompletadas > 0
    ? Math.round((datos.resumen.evaluacionesRecomendadas / datos.resumen.evaluacionesCompletadas) * 100)
    : 0;
  const documentos = datos
    ? Object.fromEntries(datos.documentos.map((d) => [d.etiqueta, d.total]))
    : {};

  return (
    <>
      <PageHeader
        title="Estadísticas"
        subtitle="Indicadores del proceso de reclutamiento: volumen, avance, evaluación y portal público."
        actions={
          <Button variant="ghost" sm onClick={() => void recargar()} disabled={cargando}>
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

      {cargando ? (
        <Empty>Cargando…</Empty>
      ) : !datos ? (
        <Empty>Sin datos para mostrar.</Empty>
      ) : (
        <div className="flex flex-col gap-4">
          {/* Indicadores */}
          <section aria-label="Indicadores generales" className="overflow-hidden rounded-xl border border-line bg-line">
            <div className="grid gap-px sm:grid-cols-2 xl:grid-cols-3">
              <Kpi label="Solicitudes Totales" value={datos.resumen.totalSolicitudes} icon="assignment" hint={`${datos.resumen.totalCandidatos} candidatos registrados`} />
              <Kpi label="En Proceso" value={datos.resumen.enProceso} icon="pending_actions" hint={`${datos.resumen.pendientes} pendientes de iniciar`} />
              <Kpi label="Finalizadas" value={datos.resumen.finalizadas} icon="task_alt" hint={`${datos.resumen.evaluacionesCompletadas} evaluaciones completadas`} />
              <Kpi label="Tasa De Recomendación" value={`${tasa}%`} icon="verified" hint={`${datos.resumen.evaluacionesRecomendadas} de ${datos.resumen.evaluacionesCompletadas} evaluaciones`} />
              <Kpi label="Días Promedio De Cierre" value={datos.resumen.diasPromedioCierre} icon="schedule" hint="Desde la solicitud hasta la evaluación" />
              <Kpi label="Postulaciones Pendientes" value={datos.resumen.postulacionesPendientes} icon="inbox" hint={`${datos.resumen.postulacionesAceptadas} aceptadas · ${datos.resumen.postulacionesRechazadas} rechazadas`} />
            </div>
          </section>

          {/* Tendencia + resultados */}
          <div className="grid gap-4 lg:grid-cols-3">
            <Card className="lg:col-span-2">
              <CardTitle title="Solicitudes Por Mes" description="Creadas y finalizadas en los últimos 12 meses." />
              <Grafico alto={260}>
                <AreaChart data={meses} margin={{ top: 8, right: 8, left: -22, bottom: 0 }}>
                  <defs>
                    <linearGradient id="creadas" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor={C.ink} stopOpacity={0.16} />
                      <stop offset="95%" stopColor={C.ink} stopOpacity={0} />
                    </linearGradient>
                    <linearGradient id="finalizadas" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor={C.bark} stopOpacity={0.18} />
                      <stop offset="95%" stopColor={C.bark} stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid stroke={C.line} strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="etiqueta" tick={{ fontSize: 11, fill: C.bark }} tickLine={false} axisLine={false} />
                  <YAxis allowDecimals={false} width={34} tick={{ fontSize: 11, fill: C.bark }} tickLine={false} axisLine={false} />
                  <Tooltip {...TOOLTIP} />
                  <Area type="monotone" dataKey="creadas" name="Creadas" stroke={C.ink} strokeWidth={2} fill="url(#creadas)" isAnimationActive={false} />
                  <Area type="monotone" dataKey="finalizadas" name="Finalizadas" stroke={C.bark} strokeWidth={2} fill="url(#finalizadas)" isAnimationActive={false} />
                </AreaChart>
              </Grafico>
              <Leyenda items={[{ color: C.ink, label: 'Creadas' }, { color: C.bark, label: 'Finalizadas' }]} />
              <p className="sr-only">
                {meses.map((m) => `${m.mes}: ${m.creadas} creadas, ${m.finalizadas} finalizadas.`).join(' ')}
              </p>
            </Card>

            <Card>
              <CardTitle title="Resultados De Evaluación" description="Solo evaluaciones completadas." />
              <div className="relative">
                <Grafico alto={200}>
                  <PieChart>
                    <Pie
                      data={datos.resultados}
                      dataKey="total"
                      nameKey="etiqueta"
                      innerRadius={58}
                      outerRadius={86}
                      paddingAngle={2}
                      isAnimationActive={false}
                    >
                      {datos.resultados.map((r) => (
                        <Cell key={r.etiqueta} fill={COLOR_RESULTADO[r.etiqueta] ?? C.bark} stroke={C.paper} strokeWidth={2} />
                      ))}
                    </Pie>
                    <Tooltip {...TOOLTIP} />
                  </PieChart>
                </Grafico>
                <div className="pointer-events-none absolute inset-0 grid place-items-center" aria-hidden>
                  <div className="text-center">
                    <b className="block text-[26px] font-semibold leading-none tabular-nums text-ink">{totalDe(datos.resultados)}</b>
                    <span className="mt-1 block text-[10px] text-muted">Evaluaciones</span>
                  </div>
                </div>
              </div>
              <Leyenda
                items={datos.resultados.map((r) => ({
                  color: COLOR_RESULTADO[r.etiqueta] ?? C.bark,
                  label: r.etiqueta,
                  valor: r.total,
                }))}
              />
            </Card>
          </div>

          {/* Embudo + familias */}
          <div className="grid gap-4 lg:grid-cols-2">
            <Card>
              <CardTitle title="Embudo Del Proceso" description="Solicitudes detenidas en cada etapa del Planner." />
              <Grafico alto={220}>
                <BarChart data={datos.embudo} layout="vertical" margin={{ top: 4, right: 16, left: 8, bottom: 0 }}>
                  <CartesianGrid stroke={C.line} strokeDasharray="3 3" horizontal={false} />
                  <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11, fill: C.bark }} tickLine={false} axisLine={false} />
                  <YAxis type="category" dataKey="etiqueta" width={150} tick={{ fontSize: 11, fill: C.bark }} tickLine={false} axisLine={false} />
                  <Tooltip {...TOOLTIP} />
                  <Bar dataKey="total" name="Solicitudes" fill={C.ink} radius={[0, 6, 6, 0]} barSize={18} isAnimationActive={false} />
                </BarChart>
              </Grafico>
            </Card>

            <Card>
              <CardTitle title="Familias De Cargo" description="Solicitudes por familia del catálogo." />
              <Grafico alto={Math.max(220, datos.porFamilia.length * 26)}>
                <BarChart data={datos.porFamilia} layout="vertical" margin={{ top: 4, right: 16, left: 8, bottom: 0 }}>
                  <CartesianGrid stroke={C.line} strokeDasharray="3 3" horizontal={false} />
                  <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11, fill: C.bark }} tickLine={false} axisLine={false} />
                  <YAxis type="category" dataKey="etiqueta" width={140} tick={{ fontSize: 11, fill: C.bark }} tickLine={false} axisLine={false} />
                  <Tooltip {...TOOLTIP} />
                  <Bar dataKey="total" name="Solicitudes" fill={C.bark} radius={[0, 6, 6, 0]} barSize={14} isAnimationActive={false} />
                </BarChart>
              </Grafico>
            </Card>
          </div>

          {/* Carga + postulaciones */}
          <div className="grid gap-4 lg:grid-cols-2">
            <Card>
              <CardTitle title="Carga Por Evaluador" description="Solicitudes asignadas según su estado actual." />
              <Grafico alto={Math.max(200, datos.porResponsable.length * 40)}>
                <BarChart data={datos.porResponsable} layout="vertical" margin={{ top: 4, right: 16, left: 8, bottom: 0 }}>
                  <CartesianGrid stroke={C.line} strokeDasharray="3 3" horizontal={false} />
                  <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11, fill: C.bark }} tickLine={false} axisLine={false} />
                  <YAxis type="category" dataKey="nombre" width={120} tick={{ fontSize: 11, fill: C.bark }} tickLine={false} axisLine={false} />
                  <Tooltip {...TOOLTIP} />
                  <Bar dataKey="pendientes" stackId="carga" name="Pendientes" fill={C.pendiente} barSize={18} isAnimationActive={false} />
                  <Bar dataKey="enProceso" stackId="carga" name="En proceso" fill={C.proceso} barSize={18} isAnimationActive={false} />
                  <Bar dataKey="finalizadas" stackId="carga" name="Finalizadas" fill={C.ink} radius={[0, 6, 6, 0]} barSize={18} isAnimationActive={false} />
                </BarChart>
              </Grafico>
              <Leyenda
                items={[
                  { color: C.pendiente, label: 'Pendientes' },
                  { color: C.proceso, label: 'En proceso' },
                  { color: C.ink, label: 'Finalizadas' },
                ]}
              />
            </Card>

            <Card>
              <CardTitle title="Postulaciones Del Portal" description="Triaje de las postulaciones recibidas desde la web." />
              <p className="mb-3 text-[13px] text-muted">
                <b className="text-[26px] font-semibold leading-none tabular-nums text-ink">{totalPostulaciones}</b>{' '}
                postulaciones en total
              </p>
              <div className="flex h-3 overflow-hidden rounded-full bg-surface" aria-hidden>
                {datos.postulaciones.map((p) => (
                  <span
                    key={p.etiqueta}
                    style={{ width: `${totalPostulaciones ? (p.total / totalPostulaciones) * 100 : 0}%`, background: COLOR_ESTADO[p.etiqueta] ?? C.bark }}
                  />
                ))}
              </div>
              <ul className="mt-4 space-y-2">
                {datos.postulaciones.map((p) => (
                  <li key={p.etiqueta} className="flex items-center justify-between gap-2 text-[13px]">
                    <span className="flex items-center gap-2">
                      <span className="h-2.5 w-2.5 rounded-full" style={{ background: COLOR_ESTADO[p.etiqueta] ?? C.bark }} aria-hidden />
                      {p.etiqueta}
                    </span>
                    <b className="tabular-nums">{p.total}</b>
                  </li>
                ))}
              </ul>
              <p className="mt-4 border-t border-line pt-3 text-[12px] text-muted">
                Conversión: {totalPostulaciones ? Math.round((datos.resumen.postulacionesAceptadas / totalPostulaciones) * 100) : 0}% de las postulaciones fue aceptada.
              </p>
            </Card>
          </div>

          {/* Cargos + cobertura */}
          <div className="grid gap-4 lg:grid-cols-3">
            <section className="overflow-hidden rounded-xl border border-line bg-paper lg:col-span-2">
              <div className="border-b border-line px-5 py-4">
                <h2 className="titulo text-[15px] font-semibold leading-tight tracking-[-0.01em] text-ink">Cargos Con Más Solicitudes</h2>
                <p className="mt-1 text-[12px] text-muted">Ocho cargos con mayor volumen, recomendación y tiempo de cierre.</p>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-[13px]">
                  <thead className="text-left text-[11px] font-medium text-muted">
                    <tr className="border-b border-line">
                      <th className="px-5 py-2.5 font-medium">Cargo</th>
                      <th className="px-5 py-2.5 font-medium">Solicitudes</th>
                      <th className="px-5 py-2.5 font-medium text-right">Recomendados</th>
                      <th className="px-5 py-2.5 font-medium text-right">Días Promedio</th>
                    </tr>
                  </thead>
                  <tbody>
                    {datos.cargos.map((c) => (
                      <tr key={c.cargo} className="border-b border-line last:border-0 transition hover:bg-surface">
                        <td className="px-5 py-3 font-medium">{c.cargo}</td>
                        <td className="px-5 py-3">
                          <div className="flex items-center gap-2">
                            <span className="tabular-nums text-muted">{c.total}</span>
                            <span className="h-1.5 w-24 overflow-hidden rounded-full bg-surface" aria-hidden>
                              <span className="block h-full rounded-full bg-ink" style={{ width: `${(c.total / maxCargo) * 100}%` }} />
                            </span>
                          </div>
                        </td>
                        <td className="px-5 py-3 text-right tabular-nums">
                          {c.recomendados}
                          <span className="ml-1 text-[11px] text-muted">
                            ({c.total ? Math.round((c.recomendados / c.total) * 100) : 0}%)
                          </span>
                        </td>
                        <td className="px-5 py-3 text-right tabular-nums text-muted">{c.diasPromedio}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            <Card>
              <CardTitle title="Cobertura Documental" description="Documentos cargados por tipo de solicitud." />
              {[
                ['cv', 'CV'],
                ['entrevista', 'Entrevista'],
                ['informe', 'Informe'],
              ].map(([tipo, etiqueta]) => {
                const total = documentos[tipo] ?? 0;
                const base = datos.resumen.totalSolicitudes || 1;
                return (
                  <div key={tipo} className="mb-3 last:mb-0">
                    <div className="flex items-center justify-between text-[12px]">
                      <span className="text-muted">{etiqueta}</span>
                      <b className="font-medium tabular-nums text-ink">
                        {total} / {datos.resumen.totalSolicitudes}
                      </b>
                    </div>
                    <div className="mt-1 h-2 overflow-hidden rounded-full bg-surface" aria-hidden>
                      <div className="h-full rounded-full bg-ink" style={{ width: `${Math.min(100, (total / base) * 100)}%` }} />
                    </div>
                  </div>
                );
              })}
              <p className="mt-4 border-t border-line pt-3 text-[12px] text-muted">
                {datos.resumen.totalDocumentos} documentos en la biblioteca.
              </p>
            </Card>
          </div>
        </div>
      )}
    </>
  );
}
