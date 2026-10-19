// Bandeja editable + filtros + paginación + CSV (ERS RF-SOL-03, DEV-04).
// Filtros y páginas los resuelve el servidor con el alcance del rol. Cada
// edición se guarda al salir de la celda, con la versión leída: si otra
// persona guardó antes, el servidor responde conflicto y la fila se recarga.
import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { DetalleDrawer } from '../components/DetalleDrawer';
import { useToast } from '../components/useToast';
import { Alert, Button, Card, Field, Input, Select } from '../components/ui';
import { CATEGORIAS, ESTADOS_FLUJO } from '../lib/constants';
import { textoError } from '../lib/acciones';
import { guardarArchivo } from '../lib/descargas';
import { fechaHoraLegible, puedeMover } from '../lib/logic';
import { puede } from '../lib/permisos';
import { useCarga } from '../lib/useCarga';
import { useAcciones, useStore } from '../lib/useStore';
import type { CambiosSolicitud, EstadoFlujo, FiltroSolicitudes, Pagina, Solicitud } from '../lib/types';

const PAGINA_VACIA: Pagina<Solicitud> = { items: [], total: 0, page: 1, pages: 1 };

export function BandejaPage() {
  const { api, state, usuario } = useStore();
  const acciones = useAcciones();
  const toast = useToast();
  const [params, setParams] = useSearchParams();
  const [q, setQ] = useState(params.get('q') ?? '');
  const [qAplicada, setQAplicada] = useState(q);
  const [familia, setFamilia] = useState('');
  const [estado, setEstado] = useState('');
  const [reclutador, setReclutador] = useState('');
  const [categoria, setCategoria] = useState('');
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(25);
  const [error, setError] = useState('');
  const [openId, setOpenId] = useState<string | null>(null);

  const editable = puede(usuario, 'solicitud:crear');
  const filtro: FiltroSolicitudes = useMemo(
    () => ({ q: qAplicada, familia, estado, reclutador, categoria, page, perPage }),
    [qAplicada, familia, estado, reclutador, categoria, page, perPage],
  );

  // Búsqueda con debounce para no consultar en cada tecla (REQ-FE-07).
  useEffect(() => {
    const id = window.setTimeout(() => {
      setQAplicada(q);
      setPage(1);
    }, 300);
    return () => window.clearTimeout(id);
  }, [q]);

  const carga = useCarga(JSON.stringify(filtro), () => acciones.leer(() => api.listarSolicitudes(filtro)));
  const pagina = carga.datos ?? PAGINA_VACIA;
  const cargando = carga.cargando;
  const recargar = carga.recargar;

  // Las ediciones actualizan el store; la fila muestra la versión más nueva.
  const items = pagina.items.map((s) => state.solicitudes.find((x) => x.id === s.id && x.version > s.version) ?? s);

  async function guardar(d: Solicitud, cambios: CambiosSolicitud): Promise<boolean> {
    try {
      await acciones.actualizarSolicitud(d, cambios);
      setError('');
      toast('Cambios guardados');
      return true;
    } catch (err) {
      setError(textoError(err));
      recargar();
      return false;
    }
  }

  async function mover(d: Solicitud, destino: EstadoFlujo) {
    try {
      await acciones.transicionar(d, destino);
      toast(`Movida a ${destino}`);
    } catch (err) {
      setError(textoError(err));
      recargar();
    }
  }

  async function eliminar(d: Solicitud) {
    const motivo = window.prompt(`Motivo para enviar a papelera la solicitud de ${d.nombre}:`);
    if (motivo === null) return;
    try {
      await acciones.eliminarSolicitud(d.id, motivo);
      toast('Enviada a papelera');
      recargar();
    } catch (err) {
      setError(textoError(err));
    }
  }

  async function exportarCSV() {
    try {
      guardarArchivo(await acciones.leer(() => api.exportarCSV(filtro)), 'solicitudes.csv');
    } catch (err) {
      setError(`No se pudo exportar: ${textoError(err)}`);
    }
  }

  function limpiarFiltros() {
    setQ('');
    setQAplicada('');
    setFamilia('');
    setEstado('');
    setReclutador('');
    setCategoria('');
    setPage(1);
    setParams({});
  }

  const filtroSelect = (setter: (v: string) => void) => (e: React.ChangeEvent<HTMLSelectElement>) => {
    setter(e.target.value);
    setPage(1);
  };

  return (
    <div>
      <div className="flex justify-between items-end gap-3 flex-wrap mb-4">
        <div>
          <h2 className="text-2xl font-semibold">Bandeja ({pagina.total})</h2>
          <p className="text-muted text-sm mt-1">Los cambios se guardan al salir de cada celda. Las celdas marcadas están incompletas.</p>
        </div>
        {(editable || puede(usuario, 'solicitud:ver_todas')) && (
          <Button variant="ghost" sm onClick={() => void exportarCSV()}>Exportar CSV</Button>
        )}
      </div>

      {error && <Alert tone="err">{error}</Alert>}
      {carga.error && <Alert tone="err">No se pudo cargar la bandeja: {carga.error}</Alert>}

      <div className="bg-paper border border-line rounded-xl p-4 flex gap-3 flex-wrap items-end mb-4">
        <Field label="Buscar">
          <Input value={q} onChange={(e) => { setQ(e.target.value); setParams(e.target.value ? { q: e.target.value } : {}); }} className="!h-9" />
        </Field>
        <Field label="Familia">
          <Select value={familia} onChange={filtroSelect(setFamilia)} className="!h-9">
            <option value="">Todas</option>
            {state.catalogos.familias.map((x) => <option key={x}>{x}</option>)}
          </Select>
        </Field>
        <Field label="Estado">
          <Select value={estado} onChange={filtroSelect(setEstado)} className="!h-9">
            <option value="">Todos</option>
            {ESTADOS_FLUJO.map((x) => <option key={x}>{x}</option>)}
          </Select>
        </Field>
        <Field label="Reclutador">
          <Select value={reclutador} onChange={filtroSelect(setReclutador)} className="!h-9">
            <option value="">Todos</option>
            {state.catalogos.reclutadores.map((x) => <option key={x}>{x}</option>)}
          </Select>
        </Field>
        <Field label="Categoría">
          <Select value={categoria} onChange={filtroSelect(setCategoria)} className="!h-9">
            <option value="">Todas</option>
            {CATEGORIAS.map((x) => <option key={x}>{x}</option>)}
            <option value="__empty">Sin categoría (faltante)</option>
          </Select>
        </Field>
        <Button variant="ghost" sm onClick={limpiarFiltros}>Limpiar filtros</Button>
      </div>

      <Card className="!p-2.5 overflow-x-auto">
        <table className="w-full border-collapse text-[13px]" aria-busy={cargando}>
          <thead>
            <tr>
              {['Candidato', 'Cargo', 'Familia', 'Ubicación', 'Reclutador', 'Analista', 'Evaluador', 'CECO', 'Origen', 'Entrevista', 'Envío', 'Categoría', 'Estado', 'Acciones'].map((h) => (
                <th key={h} className="text-left font-mono uppercase text-[10px] tracking-[.12em] text-muted font-semibold px-3 py-3 border-b border-line whitespace-nowrap">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {cargando && items.length === 0 && (
              <tr><td colSpan={14} className="text-center py-8 text-muted" role="status">Cargando…</td></tr>
            )}
            {!cargando && items.length === 0 && (
              <tr><td colSpan={14} className="text-center py-8 text-muted">Sin resultados para este filtro.</td></tr>
            )}
            {items.map((d) => (
              <tr key={d.id} className="hover:bg-surface">
                <td className="px-3 py-2.5 border-b border-line font-medium whitespace-nowrap">{d.nombre}</td>
                <td className="px-3 py-2.5 border-b border-line">
                  <CeldaTexto key={`cargo-${d.version}`} valor={d.cargo} disabled={!editable} etiqueta="Cargo" onGuardar={(v) => guardar(d, { cargo: v })} />
                </td>
                <td className="px-3 py-2.5 border-b border-line">
                  <select aria-label="Familia" value={d.familia} disabled={!editable} onChange={(e) => void guardar(d, { familia: e.target.value })} className="w-full bg-transparent border border-transparent rounded-md h-9 px-2 hover:border-line">
                    {state.catalogos.familias.map((x) => <option key={x}>{x}</option>)}
                  </select>
                </td>
                <td className="px-3 py-2.5 border-b border-line whitespace-nowrap">{d.ubicacion}</td>
                <td className="px-3 py-2.5 border-b border-line">
                  <select aria-label="Reclutador" value={d.reclutador} disabled={!editable} onChange={(e) => void guardar(d, { reclutador: e.target.value })} className="w-full bg-transparent border border-transparent rounded-md h-9 px-2 hover:border-line">
                    {[d.reclutador, ...state.catalogos.reclutadores.filter((r) => r !== d.reclutador)].map((x) => <option key={x}>{x}</option>)}
                  </select>
                </td>
                <td className="px-3 py-2.5 border-b border-line whitespace-nowrap">{d.analista || '—'}</td>
                <td className="px-3 py-2.5 border-b border-line whitespace-nowrap">{d.evaluador || <span className="text-red-700">Sin asignar</span>}</td>
                <td className="px-3 py-2.5 border-b border-line">
                  <CeldaTexto key={`ceco-${d.version}`} valor={d.ceco} disabled={!editable} etiqueta="CECO" mono onGuardar={(v) => guardar(d, { ceco: v })} />
                </td>
                <td className="px-3 py-2.5 border-b border-line">
                  <span className={`inline-flex items-center rounded-full h-8 px-3 text-xs border ${d.origen === 'INTERNO' ? 'bg-ink text-paper border-ink' : 'bg-paper text-muted border-line'}`}>{d.origen}</span>
                </td>
                <td className="px-3 py-2.5 border-b border-line whitespace-nowrap font-mono text-xs">{fechaHoraLegible(d.fechaEntrev) || '—'}</td>
                <td className="px-3 py-2.5 border-b border-line whitespace-nowrap">{d.fechaEnvio || '—'}</td>
                <td className={`px-3 py-2.5 border-b border-line whitespace-nowrap ${d.categoria ? '' : 'text-red-700'}`}>{d.categoria || 'Pendiente'}</td>
                <td className="px-3 py-2.5 border-b border-line">
                  <select
                    aria-label="Estado"
                    value={d.estado}
                    disabled={!puede(usuario, 'solicitud:transicionar')}
                    onChange={(e) => void mover(d, e.target.value as EstadoFlujo)}
                    className="w-full bg-transparent border border-transparent rounded-md h-9 px-2"
                  >
                    {ESTADOS_FLUJO.map((x) => (
                      <option key={x} disabled={x !== d.estado && !puedeMover(usuario.rol, d.estado, x).ok}>{x}</option>
                    ))}
                  </select>
                </td>
                <td className="px-3 py-2.5 border-b border-line whitespace-nowrap">
                  <Button variant="ghost" sm onClick={() => setOpenId(d.id)}>Ver</Button>{' '}
                  {editable && <Button variant="ghost" sm aria-label={`Enviar a papelera ${d.nombre}`} onClick={() => void eliminar(d)}>🗑</Button>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>

      <div className="flex gap-2.5 items-center mt-3 text-[13px] text-muted">
        <Button variant="ghost" sm disabled={page <= 1 || cargando} onClick={() => setPage(page - 1)}>Anterior</Button>
        <span>Página {pagina.page} de {pagina.pages} · {pagina.total} resultados</span>
        <Button variant="ghost" sm disabled={page >= pagina.pages || cargando} onClick={() => setPage(page + 1)}>Siguiente</Button>
        <span className="flex-1" />
        <label>
          Filas{' '}
          <select value={perPage} onChange={(e) => { setPerPage(Number(e.target.value)); setPage(1); }} className="border border-line rounded-md h-8 px-2">
            <option>10</option>
            <option>25</option>
            <option>50</option>
          </select>
        </label>
      </div>

      {openId !== null && <DetalleDrawer id={openId} onClose={() => { setOpenId(null); recargar(); }} />}
    </div>
  );
}

/** Celda editable que guarda al perder el foco (no en cada tecla). */
function CeldaTexto({ valor, disabled, etiqueta, mono = false, onGuardar }: {
  valor: string;
  disabled: boolean;
  etiqueta: string;
  mono?: boolean;
  onGuardar: (valor: string) => Promise<boolean>;
}) {
  const [borrador, setBorrador] = useState(valor);
  const [guardando, setGuardando] = useState(false);

  async function confirmar() {
    const limpio = borrador.trim();
    if (limpio === valor || guardando) return;
    if (!limpio) {
      setBorrador(valor);
      return;
    }
    setGuardando(true);
    const ok = await onGuardar(limpio);
    setGuardando(false);
    // Si el servidor rechazó el cambio, la celda vuelve al valor confirmado.
    if (!ok) setBorrador(valor);
  }

  return (
    <input
      aria-label={etiqueta}
      value={borrador}
      disabled={disabled || guardando}
      onChange={(e) => setBorrador(e.target.value)}
      onBlur={() => void confirmar()}
      onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()}
      className={`w-full bg-transparent border border-transparent rounded-md h-9 px-2 hover:border-line focus:border-ink ${mono ? 'font-mono text-xs' : ''}`}
    />
  );
}
