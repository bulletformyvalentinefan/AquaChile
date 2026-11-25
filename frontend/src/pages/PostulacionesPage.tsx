import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { mensajeError } from '../api/cliente';
import { apiPostulaciones } from '../api/postulaciones';
import { apiPortal } from '../api/portal';
import { apiUsuarios } from '../api/usuarios';
import { Modal } from '../components/Modal';
import { Alert, Button, Card, Chip, Empty, Field, Input, PageHeader, Select } from '../components/ui';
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
  const [params, setParams] = useSearchParams();
  const esMovil = useMediaQuery('(max-width: 767px)');
  const offset = offsetValido(params.get('offset'));
  const estado = (params.get('estado') ?? 'Pendiente') as EstadoPostulacion;
  const estadoPlural = estado === 'Pendiente' ? 'pendientes' : `${estado.toLowerCase()}s`;
  const cargo = params.get('cargo') ?? '';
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
      keywords: keywords.join(','),
      modo,
      soloCoincidencias: soloCoincidencias ? 'true' : 'false',
    }),
    [clave],
  );
  const [accion, setAccion] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [solicitudAceptada, setSolicitudAceptada] = useState<{ id: string; nombre: string } | null>(null);
  const [errorAccion, setErrorAccion] = useState<string | null>(null);
  const [porAceptar, setPorAceptar] = useState<Postulacion | null>(null);
  const [responsableId, setResponsableId] = useState('');
  const { datos: evaluadores } = useCarga(() => apiUsuarios.listar('evaluador'), []);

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

  const hayFiltrosAts = Boolean(cargo || keywords.length || modo !== 'todas' || !soloCoincidencias);

  // Genera un enlace nuevo para que el candidato consulte su postulación.
  async function reenviarAcceso(postulacion: Postulacion) {
    setAccion(postulacion.id);
    setErrorAccion(null);
    try {
      const acceso = await apiPortal.crearAcceso(postulacion.id);
      const enlace = `${window.location.origin}/mi-postulacion/${acceso.token}`;
      setAviso(`Link del candidato: ${enlace}`);
    } catch (err) {
      setErrorAccion(mensajeError(err));
    } finally {
      setAccion(null);
    }
  }

  // Acepta o rechaza una postulación y recarga el listado (o retrocede de página).
  async function ejecutar(id: string, aceptar: boolean, evaluadorId?: string) {
    setAccion(id);
    setAviso(null);
    setSolicitudAceptada(null);
    setErrorAccion(null);
    let cambioOk = false;
    try {
      if (aceptar) {
        if (!evaluadorId) return;
        const aceptada = await apiPostulaciones.aceptar(id, evaluadorId);
        cambioOk = true;
        setPorAceptar(null);
        if (aceptada.solicitudId) setSolicitudAceptada({ id: aceptada.solicitudId, nombre: aceptada.nombre });
        if (aceptada.enlaceCandidato) {
          setAviso(`Postulación aceptada. Link del candidato: ${aceptada.enlaceCandidato}. La carpeta y el CV se están preparando en SharePoint.`);
        } else {
          setAviso('Postulación aceptada. La carpeta y el CV se están preparando en SharePoint.');
        }
      } else {
        const motivo = window.prompt('Motivo del rechazo') ?? '';
        if (!motivo.trim()) {
          setAccion(null);
          return;
        }
        await apiPostulaciones.rechazar(id, motivo);
        cambioOk = true;
        setAviso('Postulación rechazada y comunicada por correo.');
      }
    } catch (err) {
      setErrorAccion(mensajeError(err));
    } finally {
      if (cambioOk) {
        if (datos?.length === 1 && offset > 0) cambiarPagina(Math.max(0, offset - TAMANO_PAGINA));
        else await recargar();
      }
      setAccion(null);
    }
  }

  return (
    <>
      <PageHeader
        title="Postulaciones"
        subtitle={!cargando && !error && datos ? `${datos.length} ${estadoPlural} en esta página` : undefined}
      />
      {aviso && (
        <Alert>
          <span>{aviso}</span>
          {solicitudAceptada && (
            <Link to={`/solicitudes/${solicitudAceptada.id}`} className="ml-1 font-medium underline">
              Abrir solicitud de {solicitudAceptada.nombre}
            </Link>
          )}
        </Alert>
      )}
      {errorAccion && <Alert tone="err">{errorAccion}</Alert>}
      {error && (
        <Alert tone="err">
          {error}{' '}
          <button className="underline" onClick={() => void recargar()}>Reintentar</button>
        </Alert>
      )}

      <Card className="mb-4">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <h2 className="titulo text-[15px] font-semibold leading-tight tracking-[-0.01em] text-ink">Filtro ATS</h2>
          <div className="flex items-center gap-2">
            <span className="text-[12px] text-muted">
              {cargando
                ? 'Filtrando…'
                : keywords.length && soloCoincidencias
                  ? `${datos?.length ?? 0} coincidencias en esta página`
                  : `${datos?.length ?? 0} postulaciones en esta página`}
            </span>
            {hayFiltrosAts && (
              <Button variant="ghost" sm onClick={() => setParams({ estado })}>
                Limpiar filtros
              </Button>
            )}
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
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
              placeholder="Ej: operario"
              onBuscar={(valor) => setFiltro('cargo', valor)}
            />
          </Field>
          <Field label="Modo de palabras" htmlFor="filtro-modo">
            <Select id="filtro-modo" value={modo} onChange={(e) => setFiltro('modo', e.target.value)}>
              <option value="todas">Todas las palabras</option>
              <option value="alguna">Cualquier palabra</option>
              <option value="excluir">Excluir palabras</option>
            </Select>
          </Field>
          <Field label="Agregar palabra clave" htmlFor="filtro-keyword">
            <div className="flex gap-2">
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
              <Button sm onClick={agregarKeyword} disabled={!keywordInput.trim()}>
                Agregar
              </Button>
            </div>
          </Field>
        </div>

        {keywords.length > 0 && (
          <div className="mt-3 flex flex-wrap items-center gap-2" aria-label="Palabras clave activas">
            {keywords.map((keyword) => (
              <span key={keyword} className="inline-flex items-center gap-1 rounded-full border border-line bg-surface px-2.5 py-1 text-[11px]">
                <span className="font-medium text-ink">{keyword}</span>
                <button
                  type="button"
                  aria-label={`Quitar palabra ${keyword}`}
                  className="text-muted hover:text-danger"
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
                    <p className="font-medium text-ink">{p.nombre}</p>
                    <p className="text-[12px] text-muted">{p.cargo} · {p.familia}</p>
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
                    <a className="underline" href={enlaceCv(p.cvUrl)} target="_blank" rel="noopener noreferrer">Ver CV</a>
                  ) : <span className="text-muted">Sin CV</span>}
                  <span className="text-muted">{new Date(p.creadoEn).toLocaleDateString('es-CL')}</span>
                </div>
                {p.mensaje && <p className="mt-2 line-clamp-3 text-[12px] text-muted">{p.mensaje}</p>}
                <div className="mt-3 flex justify-end gap-2 border-t border-line pt-3">
                  {p.estado === 'Pendiente' ? (
                    <>
                      <Button sm disabled={accion !== null} onClick={() => { setResponsableId(''); setPorAceptar(p); }}>Aceptar</Button>
                      <Button sm variant="ghost" disabled={accion !== null} onClick={() => void ejecutar(p.id, false)}>Rechazar</Button>
                    </>
                  ) : p.estado === 'Aceptada' && p.solicitudId ? (
                    <Link to={`/solicitudes/${p.solicitudId}`} className="text-[12px] underline">Abrir solicitud</Link>
                  ) : (
                    <span className="text-[11px] text-muted">{p.estado}</span>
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
                ? 'No hay CVs que coincidan con el filtro actual.'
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
                  <tr key={p.id} className="border-b border-line last:border-0 transition hover:bg-surface">
                    <td className="px-4 py-3">
                      <div className="font-medium">{p.nombre}</div>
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
                      {enlaceCv(p.cvUrl) ? (
                        <a className="underline" href={enlaceCv(p.cvUrl)} target="_blank" rel="noopener noreferrer">Ver CV</a>
                      ) : <span className="text-muted">Sin CV adjunto</span>}
                      {p.sinTexto && (
                        <Chip tone="pendiente" className="!h-6 !text-[10px]">CV sin texto: revisar manual</Chip>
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
                      <p className="mt-1 whitespace-pre-wrap break-words max-w-sm text-[11px]">{p.mensaje || 'Sin mensaje'}</p>
                    </td>
                    <td className="px-4 py-3 hidden md:table-cell"><Chip>{p.familia}</Chip></td>
                    <td className="px-4 py-3 hidden sm:table-cell">
                      {new Date(p.creadoEn).toLocaleString('es-CL', { dateStyle: 'short', timeStyle: 'short' })}
                    </td>
                    <td className="px-4 py-3 text-right">
                      {p.estado === 'Pendiente' ? (
                        <div className="flex gap-2 justify-end">
                          <Button sm disabled={accion !== null} onClick={() => { setResponsableId(''); setPorAceptar(p); }}>Aceptar</Button>
                          <Button sm variant="ghost" disabled={accion !== null} onClick={() => void ejecutar(p.id, false)}>Rechazar</Button>
                        </div>
                      ) : (
                        <div className="flex flex-col items-end gap-1">
                          <span className="text-[11px] text-muted">{p.estado}</span>
                          {p.estado === 'Aceptada' && p.solicitudId && (
                            <Link to={`/solicitudes/${p.solicitudId}`} className="text-[12px] underline">Abrir solicitud</Link>
                          )}
                          {p.estado === 'Aceptada' && (
                            <Button sm variant="ghost" disabled={accion !== null} onClick={() => void reenviarAcceso(p)}>
                              Reenviar acceso
                            </Button>
                          )}
                        </div>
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
              disabled={!responsableId || accion !== null}
              onClick={() => void ejecutar(porAceptar.id, true, responsableId)}
            >
              {accion === porAceptar.id ? 'Aceptando…' : 'Aceptar y asignar'}
            </Button>
          </div>
        </Modal>
      )}
    </>
  );
}
