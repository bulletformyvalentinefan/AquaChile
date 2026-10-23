import { useEffect, useState } from 'react';
import { fetchMetricas } from '../../lib/api';
import type { MetricasApi } from '../../lib/api-client';
import { useAuth } from '../../lib/auth';
import { Button, Card, Empty } from '../ui';

export function MetricasReales() {
  const { perfil, loading, error, revision } = useAuth();
  if (loading) return <p role="status">Cargando perfil para metricas...</p>;
  if (error || !perfil) return <p role="alert">No se pudo verificar el acceso a metricas.</p>;
  if (!perfil.permisos.includes('metricas:ver')) {
    return <p role="alert">Sin permiso para ver metricas.</p>;
  }
  return <Agregados key={`${perfil.id}:${perfil.rol}:${revision}`} propias={perfil.rol === 'analista'} />;
}

function Agregados({ propias }: { propias: boolean }) {
  const [data, setData] = useState<MetricasApi | null>(null);
  const [error, setError] = useState(false);
  const [loading, setLoading] = useState(true);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    async function load() {
      try {
        const result = await fetchMetricas(controller.signal);
        if (!('por_categoria' in result)) throw new Error('Se requieren agregados del servidor.');
        if (active) setData(result);
      } catch {
        if (active) setError(true);
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => { active = false; controller.abort(); };
  }, [attempt]);

  return <div>
    <h2 className="text-2xl font-semibold">Métricas</h2>
    <p className="text-muted text-sm mt-1 mb-5">{propias ? 'Agregados de tus solicitudes calculados por el servidor.' : 'Agregados globales del servidor.'} No se calculan desde los registros cargados.</p>
    {loading && <p role="status">Cargando metricas...</p>}
    {error && <div role="alert"><p>No se pudieron cargar las metricas.</p><Button onClick={() => {
      setLoading(true);
      setError(false);
      setData(null);
      setAttempt((n) => n + 1);
    }}>Reintentar</Button></div>}
    {!loading && !error && data && <>
      <div className="grid gap-4" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(240px,1fr))' }}>
        <Card><h3 className="text-base font-semibold">{propias ? 'Total de tus solicitudes' : 'Total del servidor'}</h3><p className="text-2xl font-bold">{data.total}</p></Card>
        <Card><h3 className="text-base font-semibold">Timing promedio</h3><p>{data.timing_promedio_dias === null ? 'Sin datos de timing' : `${data.timing_promedio_dias} dias`}</p><p className="text-xs text-muted">Solicitud a envio</p></Card>
      </div>
      {data.total === 0 && <Empty>Sin registros para metricas.</Empty>}
      <div className="grid gap-4 mt-4" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(280px,1fr))' }}>
        <Distribucion title="Por categoria" columns={['Categoria', 'Cantidad']} rows={data.por_categoria.map((x) => [x.categoria || 'Sin categoria', x.cantidad])} />
        <Distribucion title="Por familia y origen" columns={['Familia', 'Origen', 'Cantidad']} rows={data.por_familia_origen.map((x) => [x.familia || 'Sin familia', x.origen || 'Sin origen', x.cantidad])} />
        <Distribucion title="Por reclutador" columns={['Reclutador', 'Cantidad']} rows={data.por_reclutador.map((x) => [x.reclutador || 'Sin reclutador', x.cantidad])} />
        <Distribucion title="Por mes" columns={['Mes', 'Cantidad']} rows={data.por_mes.map((x) => [x.mes, x.cantidad])} />
      </div>
      <p className="text-xs text-muted mt-4">El servidor no entrega desglose mensual por origen ni embudo del flujo. No se estiman estos datos.</p>
    </>}
  </div>;
}

function Distribucion({ title, columns, rows }: { title: string; columns: string[]; rows: (string | number)[][] }) {
  return <Card>
    <h3 className="text-base font-semibold mb-2">{title}</h3>
    {rows.length === 0 ? <Empty>Sin datos para esta distribucion.</Empty> : <div className="overflow-x-auto"><table className="w-full text-sm">
      <thead><tr>{columns.map((column) => <th key={column} className="text-left py-2">{column}</th>)}</tr></thead>
      <tbody>{rows.map((row, index) => <tr key={index} className="border-t border-line">{row.map((value, cell) => <td key={cell} className="py-2">{value}</td>)}</tr>)}</tbody>
    </table></div>}
  </Card>;
}
