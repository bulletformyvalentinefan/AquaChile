// Archivos: navegador sobre la biblioteca real de SharePoint.
// El evaluador entra siempre desde una solicitud asignada; el resto puede
// navegar la biblioteca completa.
import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { apiM365 } from '../api/m365';
import { apiSolicitudes } from '../api/solicitudes';
import { Alert, Button, Card, Chip, Empty, LinkButton, PageHeader } from '../components/ui';
import { useSesion } from '../context/SesionContext';
import { useCarga } from '../lib/useCarga';

function migas(ruta: string[], base: string): { label: string; ruta: string[] }[] {
  return [
    { label: base, ruta: [] },
    ...ruta.map((segmento, i) => ({ label: segmento, ruta: ruta.slice(0, i + 1) })),
  ];
}

export function ArchivosPage() {
  const { solicitudId } = useParams();
  const { usuario } = useSesion();
  const esEvaluador = usuario?.rol === 'evaluador';
  const [ruta, setRuta] = useState<string[]>([]);
  const { datos: solicitud, error: errorSolicitud } = useCarga(
    () => (solicitudId ? apiSolicitudes.obtener(solicitudId) : Promise.resolve(null)),
    [solicitudId],
  );
  const { datos: asignadas } = useCarga(
    () => (esEvaluador && !solicitudId ? apiSolicitudes.listar({ limit: 50 }) : Promise.resolve([])),
    [esEvaluador, solicitudId],
  );
  const { datos, cargando, error, recargar } = useCarga(
    () => (esEvaluador && !solicitudId ? Promise.resolve([]) : apiM365.archivos(ruta.join('/'), solicitudId)),
    [ruta.join('/'), solicitudId, esEvaluador],
  );

  // Al cambiar de solicitud se vuelve a la raíz de su carpeta.
  useEffect(() => {
    setRuta([]);
  }, [solicitudId]);

  const base = solicitudId ? 'Carpeta del candidato' : 'SharePoint';

  return (
    <>
      <PageHeader
        title="Archivos"
        subtitle={solicitudId ? `${solicitud?.candidatoNombre ?? 'Solicitud'} · ${solicitud?.cargo ?? ''}` : 'Biblioteca de Reclutamiento en SharePoint.'}
      />

      {esEvaluador && !solicitudId ? (
        <Card>
          <p className="text-[13px] font-medium text-ink">Elige una de tus solicitudes asignadas</p>
          <p className="mt-1 text-[12px] text-muted">Solo verás las carpetas de los procesos que tienes asignados.</p>
          {!asignadas?.length ? (
            <Empty>No tienes solicitudes asignadas.</Empty>
          ) : (
            <div className="mt-4 grid gap-2 sm:grid-cols-2">
              {asignadas.map((s) => (
                <LinkButton key={s.id} to={`/archivos/${s.id}`} className="justify-start">
                  {s.candidatoNombre} · {s.cargo}
                </LinkButton>
              ))}
            </div>
          )}
        </Card>
      ) : (
        <>
          <nav aria-label="Ruta de carpetas" className="mb-4 flex flex-wrap items-center gap-1 text-[13px]">
            {migas(ruta, base).map((m, i, todas) => (
              <span key={`${i}-${m.label}`} className="flex items-center gap-1">
                {i > 0 && <span className="text-muted2" aria-hidden>›</span>}
                {i === todas.length - 1 ? (
                  <span className="rounded-lg bg-surface px-2.5 py-1.5 font-semibold text-ink">{m.label}</span>
                ) : (
                  <button type="button" className="rounded-lg px-2.5 py-1.5 text-muted hover:bg-surface hover:text-ink" onClick={() => setRuta(m.ruta)}>
                    {m.label}
                  </button>
                )}
              </span>
            ))}
          </nav>

          {error && (
            <Alert tone="err">
              {error}{' '}
              <Button sm variant="ghost" onClick={() => void recargar()}>Reintentar</Button>
            </Alert>
          )}
          {errorSolicitud && <Alert tone="err">{errorSolicitud}</Alert>}

          {!error && !errorSolicitud && (
            <Card>
              {cargando ? <Empty>Cargando…</Empty> : !datos?.length ? <Empty>Carpeta vacía.</Empty> : (
                <div className="divide-y divide-line">
                  {datos.map((item) => (
                    <div key={item.id} className="flex items-center gap-3 py-3 first:pt-0 last:pb-0">
                      <span className="material-symbols-rounded text-[22px] text-muted" aria-hidden>
                        {item.esCarpeta ? 'folder' : 'description'}
                      </span>
                      <div className="min-w-0 flex-1">
                        {item.esCarpeta ? (
                          <button type="button" className="max-w-full truncate text-left text-[13px] font-medium text-ink hover:underline" onClick={() => setRuta([...ruta, item.nombre])}>
                            {item.nombre}
                          </button>
                        ) : item.url ? (
                          <a href={item.url} target="_blank" rel="noreferrer" className="block max-w-full truncate text-[13px] font-medium text-ink hover:underline">
                            {item.nombre}
                          </a>
                        ) : (
                          <span className="block truncate text-[13px] font-medium">{item.nombre}</span>
                        )}
                        {!item.esCarpeta && item.modificado && (
                          <p className="mt-0.5 truncate text-[12px] text-muted">
                            {new Date(item.modificado).toLocaleDateString('es-CL')}
                          </p>
                        )}
                      </div>
                      {item.solicitud && (
                        <div className="hidden items-center gap-2 sm:flex">
                          <Chip tone="proceso">{item.solicitud.etapaPlanner}</Chip>
                          <Link to={`/solicitudes/${item.solicitud.id}`} className="text-[12px] font-medium text-ink hover:underline">
                            {item.solicitud.candidatoNombre} · {item.solicitud.cargo}
                          </Link>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </Card>
          )}
        </>
      )}
    </>
  );
}
