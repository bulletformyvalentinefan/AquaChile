// Bandeja: reemplaza el Excel de control con una tabla filtrable y buscable.
import { Link, useSearchParams } from 'react-router-dom';
import { Card, Empty, EstadoChip, Input, PageHeader, Select } from '../components/ui';
import { ESTADOS, FAMILIAS_CARGO } from '../lib/constants';
import { useSolicitudes } from '../lib/SolicitudesContext';
import { filtrarSolicitudes } from '../lib/solicitudes';
import type { Filtros } from '../lib/types';

export function BandejaPage() {
  const { solicitudes, cargando } = useSolicitudes();
  const [params, setParams] = useSearchParams();
  const filtros: Filtros = {
    texto: params.get('q') ?? '',
    estado: (params.get('estado') ?? '') as Filtros['estado'],
    familia: (params.get('familia') ?? '') as Filtros['familia'],
  };
  const setFiltro = (clave: string, valor: string) => {
    const p = new URLSearchParams(params);
    if (valor) p.set(clave, valor);
    else p.delete(clave);
    setParams(p, { replace: true });
  };

  const visibles = filtrarSolicitudes(solicitudes, filtros);

  return (
    <>
      <PageHeader title="Bandeja de solicitudes" subtitle={`${visibles.length} de ${solicitudes.length} solicitudes`} />

      <Card className="mb-4 grid gap-3 md:grid-cols-3">
        <Input aria-label="Buscar" placeholder="Buscar por candidato, cargo, reclutador, CECO o planta" value={filtros.texto} onChange={(e) => setFiltro('q', e.target.value)} />
        <Select aria-label="Filtrar por estado" value={filtros.estado} onChange={(e) => setFiltro('estado', e.target.value)}>
          <option value="">Todos los estados</option>
          {ESTADOS.map((e) => (
            <option key={e}>{e}</option>
          ))}
        </Select>
        <Select aria-label="Filtrar por familia" value={filtros.familia} onChange={(e) => setFiltro('familia', e.target.value)}>
          <option value="">Todas las familias</option>
          {FAMILIAS_CARGO.map((f) => (
            <option key={f}>{f}</option>
          ))}
        </Select>
      </Card>

      <Card className="p-0 overflow-x-auto">
        {cargando ? (
          <Empty>Cargando…</Empty>
        ) : visibles.length === 0 ? (
          <Empty>No hay solicitudes que coincidan con los filtros.</Empty>
        ) : (
          <table className="w-full text-[13px]">
            <thead className="text-left text-xs text-muted uppercase tracking-wide">
              <tr className="border-b border-line">
                <th className="px-4 py-3 font-medium">Candidato</th>
                <th className="px-4 py-3 font-medium">Cargo</th>
                <th className="px-4 py-3 font-medium hidden lg:table-cell">Familia</th>
                <th className="px-4 py-3 font-medium hidden md:table-cell">Reclutador</th>
                <th className="px-4 py-3 font-medium">Estado</th>
              </tr>
            </thead>
            <tbody>
              {visibles.map((s) => (
                <tr key={s.id} className="border-b border-line last:border-0 hover:bg-surface">
                  <td className="px-4 py-3">
                    <Link to={`/solicitud/${s.id}`} className="font-medium underline-offset-2 hover:underline">
                      {s.candidato}
                    </Link>
                    <div className="text-xs text-muted">{s.origen}</div>
                  </td>
                  <td className="px-4 py-3">{s.cargo}</td>
                  <td className="px-4 py-3 hidden lg:table-cell">{s.familia}</td>
                  <td className="px-4 py-3 hidden md:table-cell">{s.reclutador}</td>
                  <td className="px-4 py-3">
                    <EstadoChip estado={s.estado} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>
    </>
  );
}
