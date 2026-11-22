import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { mensajeError } from '../api/cliente';
import { apiPostulaciones } from '../api/postulaciones';
import { apiPortal } from '../api/portal';
import { Alert, Button, Card, Chip, Empty, PageHeader } from '../components/ui';
import { puede, useSesion } from '../context/SesionContext';
import { useCarga } from '../lib/useCarga';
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
  const offset = offsetValido(params.get('offset'));
  const { datos, cargando, error, recargar } = useCarga(
    () => apiPostulaciones.listar('Pendiente', { limit: TAMANO_PAGINA, offset }), [offset],
  );
  const [accion, setAccion] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [errorAccion, setErrorAccion] = useState<string | null>(null);

  // Cambia la página del listado guardando el offset en la URL.
  function cambiarPagina(nuevo: number) {
    const p = new URLSearchParams(params);
    p.set('offset', String(nuevo));
    setParams(p);
  }

  // Acepta o rechaza una postulación y recarga el listado (o retrocede de página).
  async function ejecutar(id: string, aceptar: boolean) {
    setAccion(id);
    setAviso(null);
    setErrorAccion(null);
    try {
      if (aceptar) {
        await apiPostulaciones.aceptar(id);
        const acceso = await apiPortal.crearAcceso(id);
        const enlace = `${window.location.origin}/mi-postulacion/${acceso.token}`;
        setAviso(`Postulación aceptada. Link del candidato: ${enlace}`);
      } else {
        const motivo = window.prompt('Motivo del rechazo') ?? '';
        if (!motivo.trim()) {
          setAccion(null);
          return;
        }
        await apiPostulaciones.rechazar(id, motivo);
        setAviso('Postulación rechazada y comunicada por correo.');
      }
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
        actions={<Link to="/solicitudes" className="text-[13px] font-medium underline underline-offset-4 hover:text-ink">Ver Solicitudes</Link>}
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
              <thead className="text-left text-[11px] font-medium text-muted">
                <tr className="border-b border-line">
                  <th className="px-4 py-3 font-medium">Nombre</th>
                  <th className="px-4 py-3 font-medium">Contacto</th>
                  <th className="px-4 py-3 font-medium">Cargo</th>
                  <th className="px-4 py-3 font-medium">Antecedentes</th>
                  <th className="px-4 py-3 font-medium hidden md:table-cell">Familia</th>
                  <th className="px-4 py-3 font-medium hidden sm:table-cell">Recibida</th>
                  <th className="px-4 py-3 font-medium text-right">Acciones</th>
                </tr>
              </thead>
              <tbody>
                {datos.map((p) => (
                  <tr key={p.id} className="border-b border-line last:border-0 transition hover:bg-surface">
                    <td className="px-4 py-3 font-medium">{p.nombre}</td>
                    <td className="px-4 py-3">
                      <div>{p.correo}</div>
                      <div className="text-muted tabular-nums">{p.telefono}</div>
                    </td>
                    <td className="px-4 py-3">{p.cargo}</td>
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
                      <div className="flex gap-2 justify-end">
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
