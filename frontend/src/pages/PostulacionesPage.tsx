import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { mensajeError } from '../api/cliente';
import { apiPostulaciones } from '../api/postulaciones';
import { apiPortal } from '../api/portal';
import { apiS1 } from '../api/s1';
import { apiUsuarios } from '../api/usuarios';
import { Modal } from '../components/Modal';
import { Alert, AnchorButton, Button, Card, Chip, Dato, Empty, Field, Input, LinkButton, PageHeader, Select, Textarea } from '../components/ui';
import { BusquedaInput } from '../components/BusquedaInput';
import { puede, useSesion } from '../context/SesionContext';
import { useCarga } from '../lib/useCarga';
import { useMediaQuery } from '../lib/useMediaQuery';
import type { EstadoPostulacion, Postulacion } from '../lib/types';
import { Paginacion, offsetValido, TAMANO_PAGINA } from '../components/Paginacion';

// Valida que la URL del CV sea http(s) para evitar enlaces peligrosos.
function enlaceCv(url: string | null): string | undefined {
  try {
    const enlace = new URL(url ?? '');
    return ['https:', 'http:'].includes(enlace.protocol) ? enlace.href : undefined;
  } catch {
    return undefined;
  }
}

// Concordancia del estado con la cantidad mostrada.
function etiquetaEstado(estado: EstadoPostulacion, cantidad: number): string {
  if (estado === 'Pendiente') return cantidad === 1 ? 'pendiente' : 'pendientes';
  return `${estado.toLowerCase()}${cantidad === 1 ? '' : 's'}`;
}

// Muestra el listado solo si el rol puede revisar postulaciones.
export function PostulacionesPage() {
  const { usuario } = useSesion();
  const rol = usuario?.rol ?? 'jefatura';
  if (!puede(rol, 'revisarPostulaciones')) {
    return <Alert tone="err">No tienes permisos para revisar postulaciones.</Alert>;
  }
  return <Contenido />;
}

// Contenido del listado, separado para validar permisos antes de cargar datos.
type ModoAts = 'todas' | 'alguna' | 'excluir';

function Contenido() {
  const { usuario } = useSesion();
  const rol = usuario?.rol ?? 'jefatura';
  const puedeGestionar = puede(rol, 'editarSolicitud');
  const [params, setParams] = useSearchParams();
  const esMovil = useMediaQuery('(max-width: 767px)');
  const offset = offsetValido(params.get('offset'));
  const estado = (params.get('estado') ?? 'Pendiente') as EstadoPostulacion;
  const estadoPlural = estado === 'Pendiente' ? 'pendientes' : `${estado.toLowerCase()}s`;
  const cargo = params.get('cargo') ?? '';
  const familia = params.get('familia') ?? '';
  const keywords = (params.get('keywords') ?? '').split(',').map((k) => k.trim()).filter(Boolean);
  const modo = (params.get('modo') ?? 'todas') as ModoAts;
  const soloCoincidencias = params.get('soloCoincidencias') !== 'false';
  const clave = params.toString();
  const [keywordInput, setKeywordInput] = useState('');
  const { datos, cargando, error, recargar } = useCarga(
    () => apiPostulaciones.listar(estado, {
      limit: TAMANO_PAGINA,
      offset,
      cargo,
      familia,
      keywords: keywords.join(','),
      modo,
      soloCoincidencias: soloCoincidencias ? 'true' : 'false',
    }),
    [clave],
  );
  const { datos: catalogos } = useCarga(() => apiS1.catalogos(), []);
  const cargosDisponibles = [...new Set(catalogos?.cargos.map((c) => c.nombre) ?? [])]
    .sort((a, b) => a.localeCompare(b, 'es'));
  const [detalle, setDetalle] = useState<Postulacion | null>(null);
  const [accion, setAccion] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [solicitudAceptada, setSolicitudAceptada] = useState<{ id: string | null; nombre: string } | null>(null);
  const [errorAccion, setErrorAccion] = useState<string | null>(null);
  const [porAceptar, setPorAceptar] = useState<Postulacion | null>(null);
  const [porRechazar, setPorRechazar] = useState<Postulacion | null>(null);
  const [porEliminar, setPorEliminar] = useState<Postulacion | null>(null);
  const [motivoRechazo, setMotivoRechazo] = useState('');
  const [enlaceCandidato, setEnlaceCandidato] = useState<string | null>(null);
  const [responsableId, setResponsableId] = useState('');
  const { datos: evaluadores } = useCarga(
    () => (puedeGestionar ? apiUsuarios.listar('evaluador') : Promise.resolve([])),
    [puedeGestionar],
  );

  // Cambia la página del listado guardando el offset en la URL.
  function cambiarPagina(nuevo: number) {
    const p = new URLSearchParams(params);
    p.set('offset', String(nuevo));
    setParams(p);
  }

  function setFiltro(clave: string, valor: string) {
    const p = new URLSearchParams(params);
    p.delete('offset');
    if (valor) p.set(clave, valor);
    else p.delete(clave);
    setParams(p);
  }

  function agregarKeyword() {
    const nuevas = keywordInput.split(',').map((k) => k.trim()).filter(Boolean);
    if (!nuevas.length) return;
    const siguiente = [...new Set([...keywords, ...nuevas])];
    setFiltro('keywords', siguiente.join(','));
    setKeywordInput('');
  }

  function quitarKeyword(palabra: string) {
    setFiltro('keywords', keywords.filter((k) => k !== palabra).join(','));
  }

  const hayFiltrosAts = Boolean(cargo || familia || keywords.length || modo !== 'todas' || !soloCoincidencias);

  // Genera un enlace nuevo para que el candidato consulte su postulación.
  async function reenviarAcceso(postulacion: Postulacion) {
    setAccion(postulacion.id);
    setErrorAccion(null);
    try {
      const acceso = await apiPortal.crearAcceso(postulacion.id);
      setEnlaceCandidato(`${window.location.origin}/mi-postulacion/${acceso.token}`);
      setAviso('Acceso del candidato generado.');
    } catch (err) {
      setErrorAccion(mensajeError(err));
    } finally {
      setAccion(null);
    }
  }

  async function copiarEnlace() {
    if (!enlaceCandidato) return;
    try {
      await navigator.clipboard.writeText(enlaceCandidato);
      setAviso('Enlace copiado al portapapeles.');
    } catch {
      setAviso('No se pudo copiar automáticamente. Selecciona el enlace manualmente.');
    }
  }

  // Elimina una postulación del sistema y recarga el listado.
  async function eliminar(id: string) {
    setAccion(id);
    setAviso(null);
    setErrorAccion(null);
    try {
      await apiPostulaciones.eliminar(id);
      setPorEliminar(null);
      setAviso('Postulación eliminada del sistema.');
      if (datos?.length === 1 && offset > 0) cambiarPagina(Math.max(0, offset - TAMANO_PAGINA));
      else await recargar();
    } catch (err) {
      setErrorAccion(mensajeError(err));
    } finally {
      setAccion(null);
    }
  }

  // Acepta o rechaza una postulación y recarga el listado (o retrocede de página).
  async function ejecutar(id: string, aceptar: boolean, evaluadorId?: string, motivo?: string) {
    setAccion(id);
    setAviso(null);
    setSolicitudAceptada(null);
    setEnlaceCandidato(null);
    setErrorAccion(null);
    let cambioOk = false;
    let irAAceptadas = false;
    try {
      if (aceptar) {
        if (!evaluadorId) return;
        const aceptada = await apiPostulaciones.aceptar(id, evaluadorId);
        cambioOk = true;
        irAAceptadas = true;
        setPorAceptar(null);
        setSolicitudAceptada({ id: aceptada.solicitudId ?? null, nombre: aceptada.nombre });
        setEnlaceCandidato(aceptada.enlaceCandidato ?? null);
      } else {
        if (!motivo?.trim()) return;
        await apiPostulaciones.rechazar(id, motivo);
        cambioOk = true;
        setPorRechazar(null);
        setMotivoRechazo('');
        setAviso('Postulación rechazada y comunicada por correo.');
      }
    } catch (err) {
      setErrorAccion(mensajeError(err));
    } finally {
      if (cambioOk) {
        if (irAAceptadas) {
          // La postulación salió de Pendiente: se muestra la lista de aceptadas
          // en vez de dejar una pantalla vacía con el filtro en 0.
          const p = new URLSearchParams(params);
          p.set('estado', 'Aceptada');
          p.delete('offset');
          setParams(p, { replace: true });
        } else if (datos?.length === 1 && offset > 0) {
          cambiarPagina(Math.max(0, offset - TAMANO_PAGINA));
        } else {
          await recargar();
        }
      }
      setAccion(null);
    }
  }

  return (
    <>
      <PageHeader
        title="Postulaciones"
        subtitle={!cargando && !error && datos
          ? `Mostrando ${datos.length} ${datos.length === 1 ? 'postulación' : 'postulaciones'} ${etiquetaEstado(estado, datos.length)}`
          : undefined}
      />
      {solicitudAceptada && (
        <Card className="mb-4 border-exito">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="font-semibold text-ink">Postulación aceptada</p>
              <p className="mt-0.5 text-[12px] text-muted">
                {solicitudAceptada.nombre} · La carpeta y el CV se están preparando en SharePoint.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {solicitudAceptada.id && (
                <LinkButton to={`/solicitudes/${solicitudAceptada.id}`}>
                  Abrir solicitud de {solicitudAceptada.nombre}
                </LinkButton>
              )}
              {enlaceCandidato && (
                <Button sm variant="ghost" onClick={() => void copiarEnlace()}>
                  Copiar enlace del candidato
                </Button>
              )}
            </div>
          </div>
          {enlaceCandidato && (
            <details className="mt-2 text-[11px] text-muted">
              <summary className="cursor-pointer underline">Ver enlace del candidato</summary>
              <a className="mt-1 block break-all underline" href={enlaceCandidato} target="_blank" rel="noreferrer">
                {enlaceCandidato}
              </a>
            </details>
          )}
        </Card>
      )}
      {aviso && !solicitudAceptada && <Alert>{aviso}</Alert>}
      {errorAccion && <Alert tone="err">{errorAccion}</Alert>}
      {error && (
        <Alert tone="err">
          {error}{' '}
          <Button sm variant="ghost" onClick={() => void recargar()}>Reintentar</Button>
        </Alert>
      )}

      <Card className="mb-4">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <h2 className="titulo text-[15px] font-semibold leading-tight tracking-[-0.01em] text-ink">Filtro de CV</h2>
          <div className="flex items-center gap-2">
            {hayFiltrosAts && (
              <Button variant="ghost" sm onClick={() => setParams({ estado })}>
                Limpiar filtros
              </Button>
            )}
          </div>
        </div>

        <div className={`grid gap-3 sm:grid-cols-2 ${keywords.length ? 'lg:grid-cols-4' : 'lg:grid-cols-3'}`}>
          <Field label="Estado" htmlFor="estado-postulacion">
            <Select
              id="estado-postulacion"
              value={estado}
              onChange={(e) => setFiltro('estado', e.target.value)}
            >
              <option>Pendiente</option>
              <option>Aceptada</option>
              <option>Rechazada</option>
            </Select>
          </Field>
          <Field label="Cargo" htmlFor="filtro-cargo">
            <BusquedaInput
              id="filtro-cargo"
              value={cargo}
              list="cargos-postulaciones"
              placeholder="Ej: operario"
              onBuscar={(valor) => setFiltro('cargo', valor)}
            />
          </Field>
          <Field label="Agregar palabra clave" htmlFor="filtro-keyword">
            <div className="flex items-center gap-2">
              <Input
                id="filtro-keyword"
                value={keywordInput}
                placeholder="Ej: maquinaria"
                onChange={(e) => setKeywordInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    agregarKeyword();
                  }
                }}
              />
              <Button sm className="!h-11" onClick={agregarKeyword} disabled={!keywordInput.trim()}>
                Agregar
              </Button>
            </div>
          </Field>
          {keywords.length > 0 && (
            <Field label="Modo de palabras" htmlFor="filtro-modo">
              <Select id="filtro-modo" value={modo} onChange={(e) => setFiltro('modo', e.target.value)}>
                <option value="todas">Todas las palabras</option>
                <option value="alguna">Cualquier palabra</option>
                <option value="excluir">Excluir palabras</option>
              </Select>
            </Field>
          )}
        </div>

        <datalist id="cargos-postulaciones">
          {cargosDisponibles.map((nombre) => <option key={nombre} value={nombre} />)}
        </datalist>

        {(familia || keywords.length > 0) && (
          <div className="mt-3 flex flex-wrap items-center gap-2" aria-label="Filtros activos">
            {familia && (
              <span className="inline-flex items-center gap-1 rounded-full border border-line bg-surface px-2.5 py-1 text-[11px]">
                <span className="font-medium text-ink">Familia: {familia}</span>
                <button
                  type="button"
                  aria-label={`Quitar familia ${familia}`}
                  className="inline-flex h-6 w-6 items-center justify-center rounded-full text-muted hover:bg-paper hover:text-danger"
                  onClick={() => setFiltro('familia', '')}
                >
                  ×
                </button>
              </span>
            )}
            {keywords.map((keyword) => (
              <span key={keyword} className="inline-flex items-center gap-1 rounded-full border border-line bg-surface px-2.5 py-1 text-[11px]">
                <span className="font-medium text-ink">{keyword}</span>
                <button
                  type="button"
                  aria-label={`Quitar palabra ${keyword}`}
                  className="inline-flex h-6 w-6 items-center justify-center rounded-full text-muted hover:bg-paper hover:text-danger"
                  onClick={() => quitarKeyword(keyword)}
                >
                  ×
                </button>
              </span>
            ))}
          </div>
        )}

        <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-3">
          <label className="flex items-center gap-2 text-[12px] text-ink">
            <input
              type="checkbox"
              checked={!soloCoincidencias}
              onChange={(e) => setFiltro('soloCoincidencias', e.target.checked ? 'false' : '')}
            />
            Mostrar también los CVs que no coinciden
          </label>
          <p className="max-w-xl text-[11px] leading-snug text-muted">
            La ausencia de una palabra clave no significa que el CV no sirva. Revisa el CV original antes de rechazar.
          </p>
        </div>
      </Card>

      {!error && (
        esMovil ? (
          <div className="space-y-3">
            {cargando ? (
              <Empty>Cargando…</Empty>
            ) : !datos?.length ? (
              <Empty>No hay postulaciones {estadoPlural}.</Empty>
            ) : datos.map((p) => (
              <Card key={p.id} className="p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <button
                      type="button"
                      className="text-left font-medium text-ink hover:underline"
                      onClick={() => setDetalle(p)}
                    >
                      {p.nombre}
                    </button>
                    <p className="text-[12px] text-muted">
                      {p.cargo} ·{' '}
                      <button
                        type="button"
                        className="underline"
                        title={`Filtrar por familia ${p.familia}`}
                        onClick={() => setFiltro('familia', p.familia)}
                      >
                        {p.familia}
                      </button>
                    </p>
                    <p className="break-all text-[12px] text-muted">{p.correo}</p>
                    <p className="text-[12px] text-muted">{p.telefono}</p>
                    <p className="mt-1 text-[11px] text-muted">{p.fuente}{p.campana ? ` · ${p.campana}` : ''}</p>
                  </div>
                  <div className="flex flex-col items-end gap-1">
                    {p.posibleDuplicado && <Chip tone="pendiente">Duplicado</Chip>}
                    {p.filtroEstado === 'no_cumple' && <Chip tone="rechazo">No cumple</Chip>}
                    {p.filtroEstado === 'cumple' && <Chip tone="exito">Cumple</Chip>}
                  </div>
                </div>
                <div className="mt-2 flex flex-wrap items-center gap-3 text-[12px]">
                  {enlaceCv(p.cvUrl) ? (
                    <AnchorButton href={enlaceCv(p.cvUrl)!} target="_blank" rel="noopener noreferrer">Ver CV</AnchorButton>
                  ) : <span className="text-muted">Sin CV</span>}
                  <span className="text-muted">{new Date(p.creadoEn).toLocaleDateString('es-CL')}</span>
                </div>
                {p.sinTexto && enlaceCv(p.cvUrl) && (
                  <div className="mt-1">
                    <Chip tone="pendiente" className="!h-6 !text-[10px]">CV sin texto: revisar manual</Chip>
                  </div>
                )}
                {p.mensaje && <p className="mt-2 line-clamp-3 text-[12px] text-muted">{p.mensaje}</p>}
                <div className="mt-3 flex justify-end gap-2 border-t border-line pt-3">
                  {p.estado === 'Pendiente' ? (
                    puedeGestionar ? (
                      <>
                        <Button sm variant="success" disabled={accion !== null} onClick={() => { setResponsableId(''); setPorAceptar(p); }}>Aceptar</Button>
                        <Button sm variant="ghost" disabled={accion !== null} onClick={() => { setMotivoRechazo(''); setPorRechazar(p); }}>Rechazar</Button>
                      </>
                    ) : (
                      <span className="text-[11px] text-muted">Pendiente de revisión</span>
                    )
                  ) : p.estado === 'Aceptada' && p.solicitudId ? (
                    <LinkButton to={`/solicitudes/${p.solicitudId}`}>Abrir solicitud</LinkButton>
                  ) : (
                    <span className="text-[11px] text-muted">{p.estado}</span>
                  )}
                  {puede(rol, 'eliminarPostulante') && !p.solicitudId && (
                    <Button sm variant="danger" disabled={accion !== null} onClick={() => setPorEliminar(p)}>Eliminar</Button>
                  )}
                </div>
              </Card>
            ))}
          </div>
        ) : (
          <Card className="p-0 overflow-x-auto">
          {cargando ? (
            <Empty>Cargando…</Empty>
          ) : !datos?.length ? (
            <Empty>
              {hayFiltrosAts
                ? 'No hay CVs que coincidan con el filtro actual. Prueba con menos palabras o revisa los CVs sin texto.'
                : `No hay postulaciones ${estadoPlural}.`}
            </Empty>
          ) : (
            <table className="w-full text-[13px]">
              <thead className="text-left text-[11px] font-medium text-muted">
                <tr className="border-b border-line">
                  <th className="px-4 py-3 font-medium">Nombre</th>
                  <th className="px-4 py-3 font-medium">Contacto</th>
                  <th className="px-4 py-3 font-medium">Cargo</th>
                  <th className="px-4 py-3 font-medium hidden lg:table-cell">Responsable</th>
                  <th className="px-4 py-3 font-medium">Antecedentes</th>
                  <th className="px-4 py-3 font-medium hidden md:table-cell">Familia</th>
                  <th className="px-4 py-3 font-medium hidden sm:table-cell">Recibida</th>
                  <th className="px-4 py-3 font-medium text-right">Acciones</th>
                </tr>
              </thead>
              <tbody>
                {datos.map((p) => (
                  <tr key={p.id} className="border-b border-line last:border-0">
                    <td className="px-4 py-3">
                      <button
                        type="button"
                        className="text-left font-medium hover:underline"
                        onClick={() => setDetalle(p)}
                      >
                        {p.nombre}
                      </button>
                      <div className="mt-1 flex flex-wrap gap-1">
                        {p.posibleDuplicado && <Chip tone="pendiente">Posible duplicado</Chip>}
                        {p.filtroEstado === 'no_cumple' && <Chip tone="rechazo">No cumple filtro</Chip>}
                        {p.filtroEstado === 'cumple' && <Chip tone="exito">Cumple filtro</Chip>}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <div>{p.correo}</div>
                      <div className="text-muted tabular-nums">{p.telefono}</div>
                      <div className="text-[11px] text-muted">{p.fuente}{p.campana ? ` · ${p.campana}` : ''}</div>
                    </td>
                    <td className="px-4 py-3">{p.cargo}</td>
                    <td className="px-4 py-3 hidden lg:table-cell">{p.responsableNombre ?? <span className="text-muted">Sin asignar</span>}</td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap items-center gap-2">
                        {enlaceCv(p.cvUrl) ? (
                          <AnchorButton href={enlaceCv(p.cvUrl)!} target="_blank" rel="noopener noreferrer">Ver CV</AnchorButton>
                        ) : <span className="text-muted">Sin CV adjunto</span>}
                      </div>
                      {p.sinTexto && enlaceCv(p.cvUrl) && (
                        <div className="mt-1">
                          <Chip tone="pendiente" className="!h-6 !text-[10px]">CV sin texto: revisar manual</Chip>
                        </div>
                      )}
                      {keywords.length > 0 && (
                        p.coincidencias?.length ? (
                          <div className="mt-1 flex flex-wrap gap-1">
                            {p.coincidencias.map((keyword) => (
                              <Chip key={keyword} tone="exito" className="!h-6 !text-[10px]">Coincide: {keyword}</Chip>
                            ))}
                          </div>
                        ) : (
                          <p className="mt-1 text-[11px] text-muted">Sin coincidencias con el filtro</p>
                        )
                      )}
                      {p.extracto && (
                        <p className="mt-1 line-clamp-2 max-w-sm text-[11px] leading-snug text-muted">
                          “{p.extracto}”
                        </p>
                      )}
                      {p.mensaje && p.mensaje.length > 80 ? (
                        <details className="mt-1 max-w-sm text-[11px]">
                          <summary className="cursor-pointer text-muted">Ver mensaje</summary>
                          <p className="mt-1 whitespace-pre-wrap break-words">{p.mensaje}</p>
                        </details>
                      ) : (
                        <p className="mt-1 whitespace-pre-wrap break-words max-w-sm text-[11px]">{p.mensaje || 'Sin mensaje'}</p>
                      )}
                    </td>
                    <td className="px-4 py-3 hidden md:table-cell">
                      <button
                        type="button"
                        className="text-left hover:opacity-70"
                        title={`Filtrar por familia ${p.familia}`}
                        onClick={() => setFiltro('familia', p.familia)}
                      >
                        <Chip>{p.familia}</Chip>
                      </button>
                    </td>
                    <td className="px-4 py-3 hidden sm:table-cell">
                      {new Date(p.creadoEn).toLocaleString('es-CL', { dateStyle: 'short', timeStyle: 'short' })}
                    </td>
                    <td className="px-4 py-3 text-right">
                      {p.estado === 'Pendiente' ? (
                        puedeGestionar ? (
                        <div className="flex gap-2 justify-end">
                          <Button
                            sm
                            variant="success"
                            disabled={accion !== null}
                            title={`Aceptar a ${p.nombre}`}
                            onClick={() => { setResponsableId(''); setPorAceptar(p); }}
                          >
                            Aceptar
                          </Button>
                          <Button
                            sm
                            variant="danger"
                            disabled={accion !== null}
                            title={`Rechazar a ${p.nombre}`}
                            onClick={() => {
                              setMotivoRechazo('');
                              setPorRechazar(p);
                            }}
                          >
                            Rechazar
                          </Button>
                        </div>
                        ) : (
                          <span className="text-[11px] text-muted">Pendiente de revisión</span>
                        )
                      ) : (
                        <div className="flex flex-col items-end gap-1">
                          <span className="text-[11px] text-muted">{p.estado}</span>
                          {p.estado === 'Aceptada' && p.solicitudId && (
                            <LinkButton to={`/solicitudes/${p.solicitudId}`}>Abrir solicitud</LinkButton>
                          )}
                          {puedeGestionar && p.estado === 'Aceptada' && (
                            <Button
                              sm
                              variant="ghost"
                              disabled={accion !== null}
                              title={`Generar un enlace nuevo para ${p.nombre}`}
                              onClick={() => void reenviarAcceso(p)}
                            >
                              Reenviar acceso
                            </Button>
                          )}
                        </div>
                      )}
                      {puede(rol, 'eliminarPostulante') && !p.solicitudId && (
                        <Button
                          sm
                          variant="danger"
                          className="mt-1"
                          disabled={accion !== null}
                          title={`Eliminar a ${p.nombre} de la base`}
                          onClick={() => setPorEliminar(p)}
                        >
                          Eliminar
                        </Button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          </Card>
        )
      )}
      <Paginacion offset={offset} cantidad={datos?.length ?? 0} cargando={cargando || Boolean(error) || accion !== null} cambiar={cambiarPagina} />

      {detalle && (
        <Modal titulo={detalle.nombre} cerrar={() => setDetalle(null)}>
          <dl className="grid gap-3 sm:grid-cols-2">
            <Dato label="Correo"><span className="break-all">{detalle.correo}</span></Dato>
            <Dato label="Teléfono">{detalle.telefono}</Dato>
            <Dato label="Cargo">{detalle.cargo}</Dato>
            <Dato label="Familia">{detalle.familia}</Dato>
            <Dato label="Fuente">{detalle.fuente}{detalle.campana ? ` · ${detalle.campana}` : ''}</Dato>
            <Dato label="Recibida">
              {new Date(detalle.creadoEn).toLocaleString('es-CL', { dateStyle: 'short', timeStyle: 'short' })}
            </Dato>
            <Dato label="Estado">{detalle.estado}</Dato>
            <Dato label="Responsable">{detalle.responsableNombre ?? 'Sin asignar'}</Dato>
            <Dato label="Requisición" className="sm:col-span-2">{detalle.requisicionTitulo ?? '—'}</Dato>
          </dl>

          {(detalle.posibleDuplicado || detalle.filtroEstado !== 'pendiente') && (
            <div className="mt-3 flex flex-wrap gap-1">
              {detalle.posibleDuplicado && <Chip tone="pendiente">Posible duplicado</Chip>}
              {detalle.filtroEstado === 'no_cumple' && <Chip tone="rechazo">No cumple filtro</Chip>}
              {detalle.filtroEstado === 'cumple' && <Chip tone="exito">Cumple filtro</Chip>}
            </div>
          )}

          {detalle.coincidencias?.length ? (
            <div className="mt-3 flex flex-wrap gap-1">
              {detalle.coincidencias.map((keyword) => (
                <Chip key={keyword} tone="exito" className="!h-6 !text-[10px]">Coincide: {keyword}</Chip>
              ))}
            </div>
          ) : null}
          {detalle.extracto && (
            <p className="mt-2 text-[11px] leading-snug text-muted">“{detalle.extracto}”</p>
          )}

          <div className="mt-4">
            <p className="text-[11px] font-medium text-muted">Mensaje</p>
            <p className="mt-1 whitespace-pre-wrap break-words text-[13px]">{detalle.mensaje || 'Sin mensaje'}</p>
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-3 border-t border-line pt-4">
            {enlaceCv(detalle.cvUrl) ? (
              <AnchorButton href={enlaceCv(detalle.cvUrl)!} target="_blank" rel="noopener noreferrer">Ver CV</AnchorButton>
            ) : <span className="text-[13px] text-muted">Sin CV adjunto</span>}
            {detalle.sinTexto && enlaceCv(detalle.cvUrl) && (
              <span className="text-[11px] text-muted">CV sin texto: revisar manual</span>
            )}
            {detalle.candidatoId && (
              <LinkButton to={`/candidatos/${detalle.candidatoId}`}>Ver ficha</LinkButton>
            )}
            {detalle.estado === 'Aceptada' && detalle.solicitudId && (
              <LinkButton to={`/solicitudes/${detalle.solicitudId}`}>Abrir solicitud</LinkButton>
            )}
          </div>
        </Modal>
      )}

      {porAceptar && (
        <Modal titulo={`Aceptar a ${porAceptar.nombre}`} cerrar={() => setPorAceptar(null)}>
          <p className="text-[13px] text-muted">
            Elige al evaluador responsable. La carpeta del candidato se creará dentro de su carpeta en SharePoint.
          </p>
          {porAceptar.posibleDuplicado && (
            <p className="mt-3 text-[13px] text-danger">
              Ya hay una postulación pendiente o una solicitud vigente de este correo para el mismo cargo.
              Revisa el antecedente antes de aceptar; no se fusiona ni elimina nada automáticamente.
            </p>
          )}
          <Field label="Evaluador" htmlFor="evaluador" required className="mt-4">
            <Select id="evaluador" value={responsableId} onChange={(e) => setResponsableId(e.target.value)}>
              <option value="">Selecciona…</option>
              {evaluadores?.map((u) => <option key={u.id} value={u.id}>{u.nombre}</option>)}
            </Select>
          </Field>
          <div className="mt-4 flex justify-end gap-2">
            <Button sm variant="ghost" onClick={() => setPorAceptar(null)}>Cancelar</Button>
            <Button
              sm
              variant="success"
              disabled={!responsableId || accion !== null}
              onClick={() => void ejecutar(porAceptar.id, true, responsableId)}
            >
              {accion === porAceptar.id ? 'Aceptando…' : 'Aceptar y asignar'}
            </Button>
          </div>
        </Modal>
      )}

      {porRechazar && (
        <Modal
          titulo={`Rechazar a ${porRechazar.nombre}`}
          cerrar={() => {
            setPorRechazar(null);
            setMotivoRechazo('');
          }}
        >
          <p className="text-[13px] leading-relaxed text-muted">
            Se rechazará la postulación y se enviará un correo al candidato. Esta acción no se puede deshacer.
          </p>
          <Field label="Motivo del rechazo" htmlFor="motivo-rechazo" required className="mt-4">
            <Textarea
              id="motivo-rechazo"
              rows={3}
              value={motivoRechazo}
              onChange={(e) => setMotivoRechazo(e.target.value)}
              placeholder="Explica brevemente el motivo…"
            />
          </Field>
          <div className="mt-4 flex justify-end gap-2">
            <Button
              sm
              variant="ghost"
              onClick={() => {
                setPorRechazar(null);
                setMotivoRechazo('');
              }}
            >
              Cancelar
            </Button>
            <Button
              sm
              variant="danger"
              disabled={!motivoRechazo.trim() || accion !== null}
              onClick={() => void ejecutar(porRechazar.id, false, undefined, motivoRechazo)}
            >
              {accion === porRechazar.id ? 'Rechazando…' : 'Rechazar postulación'}
            </Button>
          </div>
        </Modal>
      )}
      {porEliminar && (
        <Modal
          titulo={`Eliminar a ${porEliminar.nombre}`}
          cerrar={() => setPorEliminar(null)}
        >
          <p className="text-[13px] leading-relaxed text-muted">
            Se eliminarán la postulación, su CV y los enlaces de seguimiento del sistema.
            Esta acción no se puede deshacer.
          </p>
          <div className="mt-4 flex justify-end gap-2">
            <Button sm variant="ghost" onClick={() => setPorEliminar(null)}>Cancelar</Button>
            <Button
              sm
              variant="danger"
              disabled={accion !== null}
              onClick={() => void eliminar(porEliminar.id)}
            >
              {accion === porEliminar.id ? 'Eliminando…' : 'Eliminar postulación'}
            </Button>
          </div>
        </Modal>
      )}
    </>
  );
}
