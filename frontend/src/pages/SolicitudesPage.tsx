// Listado de solicitudes con búsqueda y filtros (RF06, RF07).
import { type ReactNode, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { apiSolicitudes } from '../api/solicitudes';
import { apiUsuarios } from '../api/usuarios';
import { mensajeError } from '../api/cliente';
import { Alert, Button, Card, Empty, EstadoChip, Field, Input, PageHeader, Select } from '../components/ui';
import { Modal } from '../components/Modal';
import { puede, useSesion } from '../context/SesionContext';
import { ESTADOS_SOLICITUD, ETAPAS_PLANNER, FAMILIAS_CARGO, RESULTADOS_PROCESO } from '../lib/catalogos';
import { fechaCorta } from '../lib/fechas';
import {
  agregarFiltroGuardado,
  eliminarFiltroGuardado,
  leerFiltrosGuardados,
  MAX_NOMBRE,
  type FiltroGuardado,
} from '../lib/filtrosGuardados';
import type { FiltrosSolicitud, ResultadoProceso } from '../lib/types';
import { useCarga } from '../lib/useCarga';
import { useMediaQuery } from '../lib/useMediaQuery';
import { BusquedaInput } from '../components/BusquedaInput';
import { Paginacion, offsetValido, TAMANO_PAGINA } from '../components/Paginacion';

const CLAVES = ['q', 'estado', 'etapa', 'familia', 'responsableId', 'sinResponsable', 'estancadas', 'entrevista', 'confirmacion', 'evaluacionPendiente', 'desde', 'hasta'] as const;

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
  const puedeVerArchivos = usuario ? puede(usuario.rol, 'verArchivos') : false;
  const [params, setParams] = useSearchParams();
  const esMovil = useMediaQuery('(max-width: 767px)');
  const filtros = Object.fromEntries(CLAVES.map((k) => [k, params.get(k) ?? ''])) as FiltrosSolicitud;
  const clave = params.toString();
  const offset = offsetValido(params.get('offset'));

  const { datos: solicitudes, cargando, error, recargar } = useCarga(() => apiSolicitudes.listar({ ...filtros, limit: TAMANO_PAGINA, offset }), [clave]);
  const { datos: responsables } = useCarga(
    () => (puedeAsignar ? apiUsuarios.listar('evaluador') : Promise.resolve([])),
    [puedeAsignar],
  );
  const { datos: cargas } = useCarga(
    () => (puedeAsignar ? apiSolicitudes.carga() : Promise.resolve([])),
    [puedeAsignar],
  );
  const [seleccion, setSeleccion] = useState<string[]>([]);
  const [modalAsignar, setModalAsignar] = useState(false);
  const [responsableAsignar, setResponsableAsignar] = useState('');
  const [rotar, setRotar] = useState(false);
  const [asignando, setAsignando] = useState(false);
  const [modalCerrar, setModalCerrar] = useState(false);
  const [resultadoCerrar, setResultadoCerrar] = useState<ResultadoProceso | ''>('');
  const [motivoCerrar, setMotivoCerrar] = useState('');
  const [cerrando, setCerrando] = useState(false);
  const [resultado, setResultado] = useState<string | null>(null);
  const [guardados, setGuardados] = useState<FiltroGuardado[]>(leerFiltrosGuardados);
  const [nombreVista, setNombreVista] = useState('');
  const [avisoVista, setAvisoVista] = useState<string | null>(null);

  // Aplica un filtro en la URL y vuelve a la primera página.
  const setFiltro = (k: string, v: string) => {
    const p = new URLSearchParams(params);
    p.delete('offset');
    if (v) p.set(k, v);
    else p.delete(k);
    setSeleccion([]);
    setParams(p, { replace: true });
  };
  const hayFiltros = CLAVES.some((k) => params.get(k));
  const hayFiltrosGuardables = CLAVES.some((k) => k !== 'q' && params.get(k));
  const filtrosAvanzados = [
    'familia', 'responsableId', 'sinResponsable', 'estancadas', 'entrevista', 'confirmacion', 'evaluacionPendiente', 'desde', 'hasta',
  ].filter((k) => params.get(k)).length;

  function guardarVista() {
    const lista = agregarFiltroGuardado(nombreVista, filtros);
    setGuardados(lista);
    setAvisoVista(lista.length ? 'Vista guardada en este navegador.' : 'Agrega al menos un filtro para guardar la vista.');
    if (lista.some((f) => f.nombre === nombreVista.trim())) setNombreVista('');
  }

  function aplicarVista(vista: FiltroGuardado) {
    const p = new URLSearchParams();
    for (const [k, v] of Object.entries(vista.filtros)) if (v) p.set(k, String(v));
    setSeleccion([]);
    setAvisoVista(null);
    setParams(p, { replace: true });
  }

  function borrarVista(nombre: string) {
    setGuardados(eliminarFiltroGuardado(nombre));
    setAvisoVista(`Vista "${nombre}" eliminada.`);
  }

  const visibles = solicitudes?.map((s) => s.id) ?? [];
  const todosSeleccionados = visibles.length > 0 && visibles.every((id) => seleccion.includes(id));

  function alternar(id: string) {
    setSeleccion((actual) => actual.includes(id) ? actual.filter((x) => x !== id) : [...actual, id]);
  }

  function alternarTodos() {
    setSeleccion(todosSeleccionados ? [] : visibles);
  }

  async function asignar() {
    if (!seleccion.length) return;
    setAsignando(true);
    setResultado(null);
    try {
      const r = await apiSolicitudes.asignarMasivo(
        seleccion,
        rotar ? { rotacion: true } : { responsableId: responsableAsignar },
      );
      const errores = r.errores.length ? ` · ${r.errores.length} con error: ${r.errores[0].error}` : '';
      setResultado(
        `${r.asignadas.length} ${r.asignadas.length === 1 ? 'solicitud asignada' : 'solicitudes asignadas'}${errores}`,
      );
      setSeleccion([]);
      setModalAsignar(false);
      setResponsableAsignar('');
      setRotar(false);
      await recargar();
    } catch (e) {
      setResultado(mensajeError(e));
    } finally {
      setAsignando(false);
    }
  }

  async function cerrarSeleccion() {
    if (!seleccion.length || !resultadoCerrar) return;
    setCerrando(true);
    setResultado(null);
    try {
      const r = await apiSolicitudes.cerrarMasivo(seleccion, resultadoCerrar, motivoCerrar.trim());
      const errores = r.errores.length ? ` · ${r.errores.length} con error: ${r.errores[0].error}` : '';
      setResultado(`${r.cerradas.length} ${r.cerradas.length === 1 ? 'solicitud cerrada' : 'solicitudes cerradas'}${errores}`);
      setSeleccion([]);
      setModalCerrar(false);
      setResultadoCerrar('');
      setMotivoCerrar('');
      await recargar();
    } catch (e) {
      setResultado(mensajeError(e));
    } finally {
      setCerrando(false);
    }
  }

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
        <div className="grid gap-3 sm:grid-cols-3">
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
          <Campo label="Etapa">
            <Select aria-label="Filtrar por etapa" value={filtros.etapa} onChange={(e) => setFiltro('etapa', e.target.value)}>
              <option value="">Todas las etapas</option>
              {ETAPAS_PLANNER.map((e) => (
                <option key={e}>{e}</option>
              ))}
            </Select>
          </Campo>
        </div>

        <details className="mt-4 border-t border-line pt-3">
          <summary className="cursor-pointer text-[13px] font-medium text-ink">
            Más filtros{filtrosAvanzados > 0 ? ` (${filtrosAvanzados} activos)` : ''}
          </summary>
          <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {puedeAsignar && (
              <Campo label="Asignación">
                <Select aria-label="Filtrar por asignación" value={filtros.sinResponsable} onChange={(e) => setFiltro('sinResponsable', e.target.value)}>
                  <option value="">Todos</option>
                  <option value="true">Sin responsable</option>
                  <option value="false">Con responsable</option>
                </Select>
              </Campo>
            )}
            <Campo label="Atención">
              <Select aria-label="Filtrar por atención" value={filtros.estancadas} onChange={(e) => setFiltro('estancadas', e.target.value)}>
                <option value="">Todas</option>
                <option value="true">Estancadas 7+ días</option>
              </Select>
            </Campo>
            <Campo label="Entrevista">
              <Select aria-label="Filtrar por entrevista" value={filtros.entrevista} onChange={(e) => setFiltro('entrevista', e.target.value)}>
                <option value="">Todas</option>
                <option value="hoy">Hoy</option>
                <option value="proximos7">Próximos 7 días</option>
              </Select>
            </Campo>
            <Campo label="Confirmación">
              <Select aria-label="Filtrar por confirmación" value={filtros.confirmacion} onChange={(e) => setFiltro('confirmacion', e.target.value)}>
                <option value="">Todas</option>
                <option value="pendiente">Sin confirmar</option>
                <option value="confirmada">Confirmada</option>
                <option value="rechazada">Rechazada</option>
                <option value="reagendar">Pide reagendar</option>
              </Select>
            </Campo>
            <Campo label="Evaluación">
              <Select aria-label="Filtrar por evaluación" value={filtros.evaluacionPendiente} onChange={(e) => setFiltro('evaluacionPendiente', e.target.value)}>
                <option value="">Todas</option>
                <option value="true">Pendiente de completar</option>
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
            {puedeAsignar && (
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
            )}
            <Campo label="Desde">
              <Input aria-label="Desde" type="date" value={filtros.desde} onChange={(e) => setFiltro('desde', e.target.value)} />
            </Campo>
            <Campo label="Hasta">
              <Input aria-label="Hasta" type="date" value={filtros.hasta} onChange={(e) => setFiltro('hasta', e.target.value)} />
            </Campo>
          </div>
        </details>

        <div className="mt-4 flex flex-wrap items-end gap-2 border-t border-line pt-3">
          <Campo label="Guardar filtros actuales como">
            <Input
              aria-label="Nombre de la vista"
              placeholder="Ej: Mis pendientes"
              maxLength={MAX_NOMBRE}
              value={nombreVista}
              onChange={(e) => setNombreVista(e.target.value)}
              className="w-56"
            />
          </Campo>
          <Button sm variant="ghost" disabled={!hayFiltrosGuardables || !nombreVista.trim()} onClick={guardarVista}>
            Guardar vista
          </Button>
          <span className="pb-2 text-[11px] text-muted">
            Solo en este navegador; no guarda la búsqueda por nombre.
          </span>
        </div>

        {guardados.length > 0 && (
          <div className="mt-3 flex flex-wrap items-center gap-2" role="group" aria-label="Vistas guardadas">
            {guardados.map((vista) => (
              <span key={vista.nombre} className="inline-flex items-center gap-1 rounded-full border border-line bg-surface px-2.5 py-1 text-[11px]">
                <button className="font-medium text-ink hover:underline" onClick={() => aplicarVista(vista)}>
                  {vista.nombre}
                </button>
                <button
                  aria-label={`Eliminar vista ${vista.nombre}`}
                  className="inline-flex h-6 w-6 items-center justify-center rounded-full text-muted hover:bg-paper hover:text-danger"
                  onClick={() => borrarVista(vista.nombre)}
                >
                  ×
                </button>
              </span>
            ))}
          </div>
        )}
        {avisoVista && <p className="mt-2 text-[11px] text-muted" role="status">{avisoVista}</p>}
      </Card>

      {error && (
        <Alert tone="err">
          {error}{' '}
          <button className="underline" onClick={() => void recargar()}>
            Reintentar
          </button>
        </Alert>
      )}

      {resultado && <Alert tone={resultado.includes('error') ? 'err' : 'info'}>{resultado}</Alert>}

      {puedeAsignar && cargas && cargas.length > 0 && (
        <Card className="mb-4">
          <details>
            <summary className="cursor-pointer text-[13px] font-semibold text-ink">Carga por evaluador</summary>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {cargas.map((c) => (
                <span key={c.id} className="rounded-full border border-line bg-surface px-2.5 py-1 text-[11px] text-muted">
                  {c.nombre}: <b className="text-ink tabular-nums">{c.activas}</b> activas
                </span>
              ))}
            </div>
          </details>
        </Card>
      )}

      {puedeAsignar && seleccion.length > 0 && (
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-line bg-surface px-3 py-2">
          <p className="text-[12px] font-medium text-ink">{seleccion.length} seleccionadas</p>
          <div className="flex flex-wrap gap-2">
            <Button sm onClick={() => setModalAsignar(true)}>
              Asignar responsable
            </Button>
            <Button sm variant="ghost" onClick={() => setModalCerrar(true)}>
              Cerrar seleccionadas
            </Button>
          </div>
        </div>
      )}

      {!error && (
        esMovil ? (
          <div className="space-y-3">
            {cargando ? (
              <Empty>Cargando…</Empty>
            ) : !solicitudes?.length ? (
              <Empty>{hayFiltros ? 'No hay solicitudes que coincidan con los filtros.' : 'Aún no hay solicitudes.'}</Empty>
            ) : solicitudes.map((s) => (
              <Card key={s.id} className="p-4">
                <div className="flex items-start gap-3">
                  {puedeAsignar && (
                    <input
                      type="checkbox"
                      aria-label={`Seleccionar ${s.candidatoNombre}`}
                      checked={seleccion.includes(s.id)}
                      onChange={() => alternar(s.id)}
                      className="mt-1"
                    />
                  )}
                  <div className="min-w-0 flex-1">
                    <Link to={`/solicitudes/${s.id}`} className="font-medium text-ink hover:underline">{s.candidatoNombre}</Link>
                    <p className="text-[12px] text-muted">{s.cargo} · {s.familia}</p>
                    <div className="mt-2 flex flex-wrap items-center gap-2">
                      <EstadoChip estado={s.estado} />
                      <span className="text-[11px] text-muted">{s.etapaPlanner}</span>
                    </div>
                    <p className="mt-2 text-[11px] text-muted">
                      {s.responsableNombre ?? 'Sin responsable'} · {fechaCorta(s.fechaSolicitud)}
                    </p>
                  </div>
                </div>
                <div className="mt-3 flex justify-end gap-3 border-t border-line pt-3 text-[12px]">
                  <Link to={`/solicitudes/${s.id}`} className="underline">Ver detalle</Link>
                  {puedeVerArchivos && <Link to={`/archivos/${s.id}`} className="underline">Archivos</Link>}
                </div>
              </Card>
            ))}
          </div>
        ) : (
          <Card className="p-0 overflow-x-auto">
        {cargando ? (
          <Empty>Cargando…</Empty>
        ) : !solicitudes?.length ? (
          <Empty>{hayFiltros ? 'No hay solicitudes que coincidan con los filtros.' : 'Aún no hay solicitudes.'}</Empty>
        ) : (
          <table className="w-full text-[13px]">
            <thead className="text-left text-[11px] font-medium text-muted">
              <tr className="border-b border-line">
                {puedeAsignar && (
                  <th className="w-8 px-2 py-3">
                    <input
                      type="checkbox"
                      aria-label="Seleccionar todas"
                      checked={todosSeleccionados}
                      onChange={alternarTodos}
                    />
                  </th>
                )}
                <th className="px-4 py-3 font-medium">Candidato</th>
                <th className="px-4 py-3 font-medium">Cargo</th>
                <th className="px-4 py-3 font-medium hidden lg:table-cell">Familia</th>
                <th className="px-4 py-3 font-medium hidden md:table-cell">Responsable</th>
                <th className="px-4 py-3 font-medium hidden sm:table-cell">Fecha</th>
                <th className="px-4 py-3 font-medium">Estado</th>
                <th className="px-4 py-3 font-medium hidden xl:table-cell">Etapa</th>
                {puedeVerArchivos && (
                  <th className="sticky right-0 bg-paper border-l border-line px-4 py-3 font-medium text-right">Acciones</th>
                )}
              </tr>
            </thead>
            <tbody>
              {solicitudes.map((s) => (
                <tr key={s.id} className={`border-b border-line last:border-0 ${seleccion.includes(s.id) ? 'bg-surface' : ''}`}>
                  {puedeAsignar && (
                    <td className="w-8 px-2 py-3">
                      <input
                        type="checkbox"
                        aria-label={`Seleccionar ${s.candidatoNombre}`}
                        checked={seleccion.includes(s.id)}
                        onChange={() => alternar(s.id)}
                      />
                    </td>
                  )}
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
                  <td className="px-4 py-3 hidden xl:table-cell text-muted">{s.etapaPlanner}</td>
                  {puedeVerArchivos && (
                    <td className="sticky right-0 bg-paper border-l border-line px-4 py-3 text-right">
                      <Link
                        to={`/archivos/${s.id}`}
                        aria-label={`Ver Archivos de ${s.candidatoNombre}`}
                        className="inline-flex h-9 items-center justify-center whitespace-nowrap rounded-[10px] border-[1.5px] border-ink bg-paper px-3 text-[12px] font-medium text-ink transition hover:bg-surface focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
                      >
                        Ver Archivos
                      </Link>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        )}
          </Card>
        )
      )}
      {/* Al cambiar de página, guarda el offset en la URL. */}
      <Paginacion offset={offset} cantidad={solicitudes?.length ?? 0} cargando={cargando || Boolean(error)} cambiar={(nuevo) => {
        const p = new URLSearchParams(params);
        p.set('offset', String(nuevo));
        setSeleccion([]);
        setParams(p);
      }} />

      {modalAsignar && (
        <Modal
          titulo={`Asignar ${seleccion.length} solicitudes`}
          cerrar={() => {
            setModalAsignar(false);
            setResponsableAsignar('');
            setRotar(false);
          }}
        >
          <label className="flex items-center gap-2 text-[12px] text-ink">
            <input type="checkbox" checked={rotar} onChange={(e) => setRotar(e.target.checked)} />
            Rotar por carga entre evaluadores
          </label>
          <Field label="Evaluador" htmlFor="asignar-responsable" required className="mt-3">
            <Select
              id="asignar-responsable"
              value={responsableAsignar}
              onChange={(e) => setResponsableAsignar(e.target.value)}
              disabled={rotar}
            >
              <option value="">Selecciona…</option>
              {cargas?.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nombre} ({c.activas} activas)
                </option>
              ))}
            </Select>
          </Field>
          <div className="mt-4 flex justify-end gap-2">
            <Button
              variant="ghost"
              onClick={() => {
                setModalAsignar(false);
                setResponsableAsignar('');
                setRotar(false);
              }}
            >
              Cancelar
            </Button>
            <Button
              disabled={asignando || (!rotar && !responsableAsignar)}
              onClick={() => void asignar()}
            >
              {asignando ? 'Asignando…' : `Asignar ${seleccion.length}`}
            </Button>
          </div>
        </Modal>
      )}

      {modalCerrar && (
        <Modal
          titulo={`Cerrar ${seleccion.length} solicitudes`}
          cerrar={() => {
            setModalCerrar(false);
            setResultadoCerrar('');
            setMotivoCerrar('');
          }}
        >
          <Field label="Resultado" htmlFor="cerrar-resultado" required>
            <Select
              id="cerrar-resultado"
              value={resultadoCerrar}
              onChange={(e) => setResultadoCerrar(e.target.value as ResultadoProceso | '')}
            >
              <option value="">Selecciona…</option>
              {RESULTADOS_PROCESO.map((r) => <option key={r}>{r}</option>)}
            </Select>
          </Field>
          <Field label="Motivo" htmlFor="cerrar-motivo" className="mt-3">
            <Input id="cerrar-motivo" value={motivoCerrar} onChange={(e) => setMotivoCerrar(e.target.value)} />
          </Field>
          <div className="mt-4 flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setModalCerrar(false)}>Cancelar</Button>
            <Button disabled={cerrando || !resultadoCerrar} onClick={() => void cerrarSeleccion()}>
              {cerrando ? 'Cerrando…' : `Cerrar ${seleccion.length}`}
            </Button>
          </div>
        </Modal>
      )}
    </>
  );
}
