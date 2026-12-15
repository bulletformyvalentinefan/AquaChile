// Reporte por familia y cargo calculado por la función PL/pgSQL reporte_por_familia().
import { apiReportes } from '../api/reportes';
import { useCarga } from '../lib/useCarga';
import { Alert, Card, Empty } from './ui';

export function ReporteFamilias() {
  const { datos, cargando, error } = useCarga(() => apiReportes.porFamilia(), []);
  return (
    <Card>
      <h2 className="font-semibold mb-3">Reporte por familia de cargo</h2>
      {error && <Alert tone="err">{error}</Alert>}
      {cargando ? (
        <Empty>Cargando…</Empty>
      ) : !datos?.length ? (
        <Empty>Aún no hay candidatos para el reporte.</Empty>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-[13px]">
            <thead className="text-left text-xs text-muted uppercase tracking-wide">
              <tr className="border-b border-line">
                <th className="py-2 pr-3 font-medium">Familia</th>
                <th className="py-2 pr-3 font-medium">Cargo</th>
                <th className="py-2 pr-3 font-medium">Candidatos</th>
                <th className="py-2 pr-3 font-medium">Evaluados</th>
                <th className="py-2 font-medium">Puntaje promedio</th>
              </tr>
            </thead>
            <tbody>
              {datos.map((f) => (
                <tr key={`${f.familia}-${f.cargo}`} className="border-b border-line last:border-0">
                  <td className="py-2 pr-3">{f.familia}</td>
                  <td className="py-2 pr-3" title={f.nombres.join(', ')}>{f.cargo}</td>
                  <td className="py-2 pr-3">{f.candidatos}</td>
                  <td className="py-2 pr-3">{f.evaluados}</td>
                  <td className="py-2">{f.puntajePromedio ?? '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  );
}
