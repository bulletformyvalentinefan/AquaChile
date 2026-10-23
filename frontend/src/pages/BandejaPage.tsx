// Bandeja editable inline + filtros + paginación + CSV (ERS RF-SOL-03).
import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { DetalleDrawer } from '../components/DetalleDrawer';
import { useToast } from '../components/useToast';
import { Button, Card, Field, Input, Select } from '../components/ui';
import { CATEGORIAS, ESTADOS_FLUJO, FAMILIAS_14, RECLUTADORES_5 } from '../lib/constants';
import { canEdit, filtrarSolicitudes } from '../lib/logic';
import { useStore } from '../lib/useStore';
import { usaFixtures } from '../lib/api';
import { serializarCSV } from '../lib/csv';
import type { Categoria, Solicitud } from '../lib/types';

export function BandejaPage() {
  const { state, dispatch } = useStore();
  const toast = useToast();
  const [params, setParams] = useSearchParams();
  const [q, setQ] = useState(params.get('q') ?? '');
  const [familia, setFamilia] = useState('');
  const [estado, setEstado] = useState('');
  const [reclutador, setReclutador] = useState('');
  const [categoria, setCategoria] = useState('');
  const [openId, setOpenId] = useState<string | null>(null);

  const lista = useMemo(
    () => filtrarSolicitudes(state.solicitudes, { q, familia, estado, reclutador, categoria }),
    [state.solicitudes, q, familia, estado, reclutador, categoria],
  );

  const pages = Math.max(1, Math.ceil(lista.length / state.perPage));
  const page = Math.min(state.page, pages - 1);
  const slice = lista.slice(page * state.perPage, page * state.perPage + state.perPage);
  const editable = usaFixtures && canEdit(state.rol);
  const hayFiltros = Boolean(q || familia || estado || reclutador || categoria);

  function cambiarFiltro(setter: (value: string) => void, value: string) {
    setter(value);
    // Al buscar de nuevo partimos desde la primera pagina, no desde la anterior.
    dispatch({ type: 'SET_PAGE', page: 0 });
  }

  function patch(id: string, p: Partial<Solicitud>) {
    if (!editable) return;
    dispatch({ type: 'UPDATE_SOLICITUD', id, patch: p });
    dispatch({ type: 'EVENTO', texto: `Edición #${id}` });
  }

  function exportarCSV() {
    const rows = [['ID', 'Candidato', 'Cargo', 'Familia', 'Estado', 'Categoria']].concat(
      lista.map((d) => [String(d.id), d.nombre, d.cargo, d.familia, d.estado, d.categoria]),
    );
    const csv = serializarCSV(rows);
    const a = document.createElement('a');
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    a.href = url;
    a.download = 'postulantes.csv';
    a.hidden = true;
    try {
      document.body.appendChild(a);
      a.click();
    } finally {
      // Esperar a que el navegador inicie la descarga antes de liberar la URL.
      setTimeout(() => {
        a.remove();
        URL.revokeObjectURL(url);
      }, 1000);
    }
    toast('CSV exportado: registros cargados que coinciden con los filtros');
  }

  function limpiarFiltros() {
    setQ('');
    setFamilia('');
    setEstado('');
    setReclutador('');
    setCategoria('');
    setParams({});
    dispatch({ type: 'SET_PAGE', page: 0 });
  }

  return (
    <div>
      <div className="flex justify-between items-end gap-3 flex-wrap mb-4">
        <div>
          <h2 className="text-2xl font-semibold">Bandeja ({lista.length})</h2>
          <p className="text-muted text-sm mt-1">{usaFixtures ? 'Demo: edición y papelera simuladas, sin persistencia real.' : 'Solo lectura: edición y papelera pendientes de integración de escritura.'} El CSV exporta solo registros cargados que coinciden con los filtros.</p>
        </div>
        <div className="flex gap-2">
          <Button variant="ghost" sm onClick={exportarCSV}>Exportar CSV</Button>
          <Button variant="ghost" sm onClick={() => toast(usaFixtures ? 'Demo simulada: no se abre Excel ni SharePoint.' : 'Integración con Excel pendiente; no se abrió ningún archivo.')}>Abrir en Excel ↗</Button>
        </div>
      </div>

      <div className="bg-paper border border-line rounded-xl p-4 flex gap-3 flex-wrap items-end mb-4">
        <Field label="Buscar"><Input value={q} onChange={(e) => { cambiarFiltro(setQ, e.target.value); setParams(e.target.value ? { q: e.target.value } : {}); }} className="!h-9" /></Field>
        <Field label="Familia">
          <Select value={familia} onChange={(e) => cambiarFiltro(setFamilia, e.target.value)} className="!h-9">
            <option value="">Todas</option>
            {FAMILIAS_14.map((x) => <option key={x}>{x}</option>)}
          </Select>
        </Field>
        <Field label="Estado">
          <Select value={estado} onChange={(e) => cambiarFiltro(setEstado, e.target.value)} className="!h-9">
            <option value="">Todos</option>
            {ESTADOS_FLUJO.map((x) => <option key={x}>{x}</option>)}
          </Select>
        </Field>
        <Field label="Reclutador">
          <Select value={reclutador} onChange={(e) => cambiarFiltro(setReclutador, e.target.value)} className="!h-9">
            <option value="">Todos</option>
            {RECLUTADORES_5.map((x) => <option key={x}>{x}</option>)}
          </Select>
        </Field>
        <Field label="Categoría">
          <Select value={categoria} onChange={(e) => cambiarFiltro(setCategoria, e.target.value)} className="!h-9">
            <option value="">Todas</option>
            {CATEGORIAS.map((x) => <option key={x}>{x}</option>)}
            <option value="__empty">Sin categoría (faltante)</option>
          </Select>
        </Field>
        <Button variant="ghost" sm disabled={!hayFiltros} onClick={limpiarFiltros}>Limpiar filtros</Button>
      </div>

      <Card className="!p-2.5 overflow-x-auto">
        <table className="w-full border-collapse text-[13px]">
          <thead>
            <tr>
              {['ID', 'Candidato', 'Cargo', 'Familia', 'Ubicación', 'Reclutador', 'Analista', 'CECO', 'Origen', 'Referencias', 'Fecha entrevista', 'Fecha envío', 'Categoría', 'Estado', 'Acciones'].map((h) => (
                <th key={h} className="text-left font-mono uppercase text-[10px] tracking-[.12em] text-muted font-semibold px-3 py-3 border-b border-line whitespace-nowrap">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {slice.length === 0 && (
              <tr><td colSpan={15} className="text-center py-8 text-muted">
                {state.error ? 'Los datos no pudieron cargarse. Usa Reintentar para volver a consultar.' : state.solicitudes.length === 0 ? 'No hay solicitudes cargadas.' : 'Sin coincidencias. Prueba otros filtros o usa Limpiar filtros.'}
              </td></tr>
            )}
            {slice.map((d) => (
              <tr key={d.id} className="hover:bg-surface">
                <td className="px-3 py-2.5 border-b border-line font-mono text-xs">{d.id}</td>
                <td className="px-3 py-2.5 border-b border-line">
                  <input value={d.nombre} disabled={!editable} onChange={(e) => patch(d.id, { nombre: e.target.value })} className="w-full bg-transparent border border-transparent rounded-md h-9 px-2 hover:border-line focus:border-ink" />
                </td>
                <td className="px-3 py-2.5 border-b border-line">
                  <input value={d.cargo} disabled={!editable} onChange={(e) => patch(d.id, { cargo: e.target.value })} className="w-full bg-transparent border border-transparent rounded-md h-9 px-2 hover:border-line focus:border-ink" />
                </td>
                <td className="px-3 py-2.5 border-b border-line">
                  <select value={d.familia} disabled={!editable} onChange={(e) => patch(d.id, { familia: e.target.value })} className="w-full bg-transparent border border-transparent rounded-md h-9 px-2 hover:border-line">
                    {FAMILIAS_14.map((x) => <option key={x}>{x}</option>)}
                  </select>
                </td>
                <td className="px-3 py-2.5 border-b border-line whitespace-nowrap">{d.ubicacion}</td>
                <td className="px-3 py-2.5 border-b border-line">{d.reclutador}</td>
                <td className="px-3 py-2.5 border-b border-line">{d.analista}</td>
                <td className="px-3 py-2.5 border-b border-line">
                  <input value={d.ceco} disabled={!editable} onChange={(e) => patch(d.id, { ceco: e.target.value })} className="w-full bg-transparent border border-transparent rounded-md h-9 px-2 font-mono text-xs hover:border-line focus:border-ink" />
                </td>
                <td className="px-3 py-2.5 border-b border-line">
                  <span className={`inline-flex items-center rounded-full h-8 px-3 text-xs border ${d.origen === 'INTERNO' ? 'bg-ink text-paper border-ink' : 'bg-paper text-muted border-line'}`}>{d.origen}</span>
                </td>
                <td className="px-3 py-2.5 border-b border-line">{d.requiereRef}</td>
                <td className="px-3 py-2.5 border-b border-line">
                  <input value={d.fechaEntrev} disabled={!editable} placeholder="—" onChange={(e) => patch(d.id, { fechaEntrev: e.target.value })} className="w-full bg-transparent border border-transparent rounded-md h-9 px-2 font-mono text-xs hover:border-line focus:border-ink" />
                </td>
                <td className="px-3 py-2.5 border-b border-line">{d.fechaEnvio || '—'}</td>
                <td className="px-3 py-2.5 border-b border-line">
                  <select value={d.categoria} disabled={!editable} onChange={(e) => patch(d.id, { categoria: e.target.value as Categoria })} className={`w-full bg-transparent border rounded-md h-9 px-2 ${d.categoria ? 'border-transparent' : 'border-red-400 bg-red-50'}`}>
                    <option value="">—</option>
                    {CATEGORIAS.map((c) => <option key={c}>{c}</option>)}
                  </select>
                </td>
                <td className="px-3 py-2.5 border-b border-line">
                  <select value={d.estado} disabled={!editable} onChange={(e) => patch(d.id, { estado: e.target.value as Solicitud['estado'] })} className="w-full bg-transparent border border-transparent rounded-md h-9 px-2">
                    {ESTADOS_FLUJO.map((x) => <option key={x}>{x}</option>)}
                  </select>
                </td>
                <td className="px-3 py-2.5 border-b border-line whitespace-nowrap">
                  <Button variant="ghost" sm onClick={() => setOpenId(d.id)}>Ver</Button>{' '}
                  {editable && <Button variant="ghost" sm onClick={() => { if (editable && confirm(`Simular papelera #${d.id} ${d.nombre}?`)) { dispatch({ type: 'DELETE_SOLICITUD', id: d.id }); toast('Demo: envío a papelera simulado'); } }}>🗑</Button>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>

      <div className="flex gap-2.5 items-center mt-3 text-[13px] text-muted">
        <Button variant="ghost" sm disabled={page === 0} onClick={() => dispatch({ type: 'SET_PAGE', page: page - 1 })}>Anterior</Button>
        <span>Página {page + 1} de {pages} · {lista.length} resultados</span>
        <Button variant="ghost" sm disabled={page >= pages - 1} onClick={() => dispatch({ type: 'SET_PAGE', page: page + 1 })}>Siguiente</Button>
        <span className="flex-1" />
        <label>
          Filas{' '}
          <select value={state.perPage} onChange={(e) => dispatch({ type: 'SET_PER_PAGE', perPage: +e.target.value })} className="border border-line rounded-md h-8 px-2">
            <option>10</option>
            <option>25</option>
            <option>50</option>
          </select>
        </label>
      </div>

      {openId !== null && <DetalleDrawer id={openId} onClose={() => setOpenId(null)} />}
    </div>
  );
}
