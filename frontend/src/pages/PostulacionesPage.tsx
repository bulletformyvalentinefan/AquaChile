import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { mensajeError } from '../api/cliente';
import { apiPostulaciones } from '../api/postulaciones';
import { Alert, Button, Card, Chip, Empty, PageHeader } from '../components/ui';
import { puede, useSesion } from '../context/SesionContext';
import { useCarga } from '../lib/useCarga';
import { Paginacion, offsetValido, TAMANO_PAGINA } from '../components/Paginacion';

function enlaceCv(url: string | null): string | undefined {
  try {
    const enlace = new URL(url ?? '');
    return ['https:', 'http:'].includes(enlace.protocol) ? enlace.href : undefined;
  } catch {
    return undefined;
  }
}

export function PostulacionesPage() {
  const { usuario } = useSesion();
  const rol = usuario?.rol ?? 'jefatura';
  if (!puede(rol, 'revisarPostulaciones')) {
    return <Alert tone="err">No tienes permisos para revisar postulaciones.</Alert>;
  }
  return <Contenido />;
}

function Contenido() {
  const [params, setParams] = useSearchParams();
  const offset = offsetValido(params.get('offset'));
  const { datos, cargando, error, recargar } = useCarga(
    () => apiPostulaciones.listar('Pendiente', { limit: TAMANO_PAGINA, offset }), [offset],
  );
  const [accion, setAccion] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [errorAccion, setErrorAccion] = useState<string | null>(null);

  // Llama al procedimiento almacenado que recorre las pendientes con cursores.
  async function aceptarLote() {
    setAccion('lote');
    setAviso(null);
    setErrorAccion(null);
    try {
      const r = await apiPostulaciones.procesarLote();
      setAviso(`Lote procesado: ${r.aceptadas} aceptada(s), ${r.omitidas} omitida(s) por correo ya registrado.`);
      await recargar();
    } catch (err) {
      setErrorAccion(mensajeError(err));
    } finally {
      setAccion(null);
    }
  }

  function cambiarPagina(nuevo: number) {
    const p = new URLSearchParams(params);
    p.set('offset', String(nuevo));
    setParams(p);
  }

  async function ejecutar(id: string, aceptar: boolean) {
    setAccion(id);
    setAviso(null);
    setErrorAccion(null);
    try {
      if (aceptar) await apiPostulaciones.aceptar(id);
      else await apiPostulaciones.rechazar(id);
      setAviso(aceptar ? 'Postulación aceptada. El candidato y la solicitud fueron creados.' : 'Postulación rechazada.');
      if (datos?.length === 1 && offset > 0) cambiarPagina(Math.max(0, offset - TAMANO_PAGINA));
      else await recargar();
    } catch (err) {
      setErrorAccion(mensajeError(err));
    } finally {
      setAccion(null);
    }
  }

  return (
    <>
      <PageHeader
        title="Postulaciones"
        subtitle={!cargando && !error && datos ? `${datos.length} pendiente${datos.length === 1 ? '' : 's'} en esta página` : undefined}
        actions={
          <div className="flex items-center gap-3">
            <Button sm disabled={accion !== null || !datos?.length} onClick={() => void aceptarLote()}>Aceptar todas (lote)</Button>
            <Link to="/solicitudes" className="text-[13px] underline">Ver solicitudes</Link>
          </div>
        }
      />
      {aviso && <Alert>{aviso}</Alert>}
      {errorAccion && <Alert tone="err">{errorAccion}</Alert>}
      {error && (
        <Alert tone="err">
          {error}{' '}
          <button className="underline" onClick={() => void recargar()}>Reintentar</button>
        </Alert>
      )}

      {!error && (
        <Card className="p-0 overflow-x-auto">
          {cargando ? (
            <Empty>Cargando…</Empty>
          ) : !datos?.length ? (
            <Empty>No hay postulaciones pendientes.</Empty>
          ) : (
            <table className="w-full text-[13px]">
              <thead className="text-left text-xs text-muted uppercase tracking-wide">
                <tr className="border-b border-line">
                  <th className="px-4 py-3 font-medium">Nombre</th>
                  <th className="px-4 py-3 font-medium">Contacto</th>
                  <th className="px-4 py-3 font-medium">Cargo</th>
                  <th className="px-4 py-3 font-medium">Antecedentes</th>
                  <th className="px-4 py-3 font-medium hidden md:table-cell">Familia</th>
                  <th className="px-4 py-3 font-medium hidden sm:table-cell">Fecha</th>
                  <th className="px-4 py-3 font-medium">Acciones</th>
                </tr>
              </thead>
              <tbody>
                {datos.map((p) => (
                  <tr key={p.id} className="border-b border-line last:border-0 hover:bg-surface">
                    <td className="px-4 py-3 font-medium">{p.nombre}</td>
                    <td className="px-4 py-3">
                      <div>{p.correo}</div>
                      <div className="text-muted">{p.telefono}</div>
                    </td>
                    <td className="px-4 py-3">{p.cargo}</td>
                    <td className="px-4 py-3">
                      {enlaceCv(p.cvUrl) ? (
                        <a className="underline" href={enlaceCv(p.cvUrl)} target="_blank" rel="noopener noreferrer">Ver CV</a>
                      ) : <span className="text-muted">Sin enlace de CV disponible</span>}
                      <p className="whitespace-pre-wrap break-words max-w-sm">{p.mensaje || 'Sin mensaje'}</p>
                    </td>
                    <td className="px-4 py-3 hidden md:table-cell"><Chip>{p.familia}</Chip></td>
                    <td className="px-4 py-3 hidden sm:table-cell">{new Date(p.creadoEn).toLocaleDateString('es-CL')}</td>
                    <td className="px-4 py-3">
                      <div className="flex gap-2">
                        <Button sm disabled={accion !== null} onClick={() => void ejecutar(p.id, true)}>Aceptar</Button>
                        <Button sm variant="ghost" disabled={accion !== null} onClick={() => void ejecutar(p.id, false)}>Rechazar</Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Card>
      )}
      <Paginacion offset={offset} cantidad={datos?.length ?? 0} cargando={cargando || Boolean(error) || accion !== null} cambiar={cambiarPagina} />
    </>
  );
}
