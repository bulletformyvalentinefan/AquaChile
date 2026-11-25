import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { mensajeError } from '../api/cliente';
import { apiPostulaciones } from '../api/postulaciones';
import { apiPortal } from '../api/portal';
import { apiUsuarios } from '../api/usuarios';
import { Modal } from '../components/Modal';
import { Alert, Button, Card, Chip, Empty, Field, PageHeader, Select } from '../components/ui';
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
function Contenido() {
  const [params, setParams] = useSearchParams();
  const esMovil = useMediaQuery('(max-width: 767px)');
  const offset = offsetValido(params.get('offset'));
  const estado = (params.get('estado') ?? 'Pendiente') as EstadoPostulacion;
  const estadoPlural = estado === 'Pendiente' ? 'pendientes' : `${estado.toLowerCase()}s`;
  const { datos, cargando, error, recargar } = useCarga(
    () => apiPostulaciones.listar(estado, { limit: TAMANO_PAGINA, offset }), [offset, estado],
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
        try {
          const acceso = await apiPortal.crearAcceso(id);
          const enlace = `${window.location.origin}/mi-postulacion/${acceso.token}`;
          setAviso(`Postulación aceptada. Link del candidato: ${enlace}. La carpeta y el CV se están preparando en SharePoint.`);
        } catch (err) {
          setErrorAccion(`La postulación fue aceptada, pero no se pudo crear el enlace del candidato: ${mensajeError(err)}`);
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
        <Field label="Estado" htmlFor="estado-postulacion">
          <Select
            id="estado-postulacion"
            value={estado}
            onChange={(e) => {
              const p = new URLSearchParams(params);
              p.set('estado', e.target.value);
              p.delete('offset');
              setParams(p);
            }}
          >
            <option>Pendiente</option>
            <option>Aceptada</option>
            <option>Rechazada</option>
          </Select>
        </Field>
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
            <Empty>No hay postulaciones {estadoPlural}.</Empty>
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
                      <p className="whitespace-pre-wrap break-words max-w-sm">{p.mensaje || 'Sin mensaje'}</p>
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
