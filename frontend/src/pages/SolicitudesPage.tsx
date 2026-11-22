// Listado de solicitudes con búsqueda y filtros (RF06, RF07).
import { type ReactNode } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { apiSolicitudes } from '../api/solicitudes';
import { apiUsuarios } from '../api/usuarios';
import { Alert, Button, Card, Empty, EstadoChip, Input, PageHeader, Select } from '../components/ui';
import { puede, useSesion } from '../context/SesionContext';
import { ESTADOS_SOLICITUD, FAMILIAS_CARGO } from '../lib/catalogos';
import { fechaCorta } from '../lib/fechas';
import type { FiltrosSolicitud } from '../lib/types';
import { useCarga } from '../lib/useCarga';
import { BusquedaInput } from '../components/BusquedaInput';
import { Paginacion, offsetValido, TAMANO_PAGINA } from '../components/Paginacion';

const CLAVES = ['q', 'estado', 'familia', 'responsableId', 'desde', 'hasta'] as const;

// Etiqueta visible del filtro; el control conserva su nombre accesible.
function Campo({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="flex flex-col gap-1.5">
      <span className="text-[12px] font-medium tracking-[-0.01em] text-ink">{label}</span>
      {children}
    </label>
  );
}

// Listado de solicitudes con búsqueda, filtros y paginación en la URL.
export function SolicitudesPage() {
  const { usuario } = useSesion();
  const puedeAsignar = usuario ? puede(usuario.rol, 'editarSolicitud') : false;
  const [params, setParams] = useSearchParams();
  const filtros = Object.fromEntries(CLAVES.map((k) => [k, params.get(k) ?? ''])) as FiltrosSolicitud;
  const clave = params.toString();
  const offset = offsetValido(params.get('offset'));

  const { datos: solicitudes, cargando, error, recargar } = useCarga(() => apiSolicitudes.listar({ ...filtros, limit: TAMANO_PAGINA, offset }), [clave]);
  const { datos: responsables } = useCarga(
    () => (puedeAsignar ? apiUsuarios.listar('evaluador') : Promise.resolve([])),
    [puedeAsignar],
  );

  // Aplica un filtro en la URL y vuelve a la primera página.
  const setFiltro = (k: string, v: string) => {
    const p = new URLSearchParams(params);
    p.delete('offset');
    if (v) p.set(k, v);
    else p.delete(k);
    setParams(p, { replace: true });
  };
  const hayFiltros = CLAVES.some((k) => params.get(k));

  return (
    <>
      <PageHeader
        title="Solicitudes De Evaluación"
        subtitle={solicitudes ? `${solicitudes.length} solicitudes en esta página` : undefined}
      />

      <Card className="mb-4">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h2 className="titulo text-[15px] font-semibold leading-tight tracking-[-0.01em] text-ink">Filtros</h2>
          {hayFiltros && (
            <Button variant="ghost" sm onClick={() => setParams({}, { replace: true })}>
              Limpiar Filtros
            </Button>
          )}
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <Campo label="Buscar">
            <BusquedaInput aria-label="Buscar" placeholder="Buscar por candidato o cargo" value={filtros.q ?? ''} onBuscar={(valor) => setFiltro('q', valor)} />
          </Campo>
          <Campo label="Estado">
            <Select aria-label="Filtrar por estado" value={filtros.estado} onChange={(e) => setFiltro('estado', e.target.value)}>
              <option value="">Todos los estados</option>
              {ESTADOS_SOLICITUD.map((e) => (
                <option key={e}>{e}</option>
              ))}
            </Select>
          </Campo>
          <Campo label="Familia">
            <Select aria-label="Filtrar por familia" value={filtros.familia} onChange={(e) => setFiltro('familia', e.target.value)}>
              <option value="">Todas las familias</option>
              {FAMILIAS_CARGO.map((f) => (
                <option key={f}>{f}</option>
              ))}
            </Select>
          </Campo>
          <Campo label="Responsable">
            <Select aria-label="Filtrar por responsable" value={filtros.responsableId} onChange={(e) => setFiltro('responsableId', e.target.value)}>
              <option value="">Todos los responsables</option>
              {responsables?.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.nombre}
                </option>
              ))}
            </Select>
          </Campo>
          <Campo label="Desde">
            <Input aria-label="Desde" type="date" value={filtros.desde} onChange={(e) => setFiltro('desde', e.target.value)} />
          </Campo>
          <Campo label="Hasta">
            <Input aria-label="Hasta" type="date" value={filtros.hasta} onChange={(e) => setFiltro('hasta', e.target.value)} />
          </Campo>
        </div>
      </Card>

      {error && (
        <Alert tone="err">
          {error}{' '}
          <button className="underline" onClick={() => void recargar()}>
            Reintentar
          </button>
        </Alert>
      )}

      {!error && <Card className="p-0 overflow-x-auto">
        {cargando ? (
          <Empty>Cargando…</Empty>
        ) : !solicitudes?.length ? (
          <Empty>{hayFiltros ? 'No hay solicitudes que coincidan con los filtros.' : 'Aún no hay solicitudes.'}</Empty>
        ) : (
          <table className="w-full text-[13px]">
            <thead className="text-left text-[11px] font-medium text-muted">
              <tr className="border-b border-line">
                <th className="px-4 py-3 font-medium">Candidato</th>
                <th className="px-4 py-3 font-medium">Cargo</th>
                <th className="px-4 py-3 font-medium hidden lg:table-cell">Familia</th>
                <th className="px-4 py-3 font-medium hidden md:table-cell">Responsable</th>
                <th className="px-4 py-3 font-medium hidden sm:table-cell">Fecha</th>
                <th className="px-4 py-3 font-medium">Estado</th>
                <th className="sticky right-0 bg-paper border-l border-line px-4 py-3 font-medium text-right">Acciones</th>
              </tr>
            </thead>
            <tbody>
              {solicitudes.map((s) => (
                <tr key={s.id} className="border-b border-line last:border-0 transition hover:bg-surface">
                  <td className="px-4 py-3">
                    <Link to={`/solicitudes/${s.id}`} className="font-medium hover:underline">
                      {s.candidatoNombre}
                    </Link>
                  </td>
                  <td className="px-4 py-3 text-muted">{s.cargo}</td>
                  <td className="px-4 py-3 hidden lg:table-cell">{s.familia}</td>
                  <td className="px-4 py-3 hidden md:table-cell">{s.responsableNombre ?? <span className="text-muted">Sin asignar</span>}</td>
                  <td className="px-4 py-3 tabular-nums text-muted hidden sm:table-cell">{fechaCorta(s.fechaSolicitud)}</td>
                  <td className="px-4 py-3">
                    <EstadoChip estado={s.estado} />
                  </td>
                  <td className="sticky right-0 bg-paper border-l border-line px-4 py-3 text-right">
                    <Link
                      to={`/archivos/${s.id}`}
                      aria-label={`Ver Archivos de ${s.candidatoNombre}`}
                      className="inline-flex h-9 items-center justify-center whitespace-nowrap rounded-[10px] border-[1.5px] border-ink bg-paper px-3 text-[12px] font-medium text-ink transition hover:bg-surface focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
                    >
                      Ver Archivos
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>}
      {/* Al cambiar de página, guarda el offset en la URL. */}
      <Paginacion offset={offset} cantidad={solicitudes?.length ?? 0} cargando={cargando || Boolean(error)} cambiar={(nuevo) => {
        const p = new URLSearchParams(params);
        p.set('offset', String(nuevo));
        setParams(p);
      }} />
    </>
  );
}
