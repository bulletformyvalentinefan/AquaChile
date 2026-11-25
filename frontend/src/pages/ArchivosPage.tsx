// Archivos: navegador único sobre la biblioteca real de SharePoint.
// La estructura local por responsable/mes ya no se usa: manda Graph.
import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { apiM365 } from '../api/m365';
import { apiSolicitudes } from '../api/solicitudes';
import { Alert, Card, Chip, Empty, PageHeader } from '../components/ui';
import { useCarga } from '../lib/useCarga';

function migas(ruta: string[]): { label: string; ruta: string[] }[] {
  return [
    { label: 'SharePoint', ruta: [] },
    ...ruta.map((segmento, i) => ({ label: segmento, ruta: ruta.slice(0, i + 1) })),
  ];
}

export function ArchivosPage() {
  const { solicitudId } = useParams();
  const [ruta, setRuta] = useState<string[]>([]);
  const { datos: solicitud, error: errorSolicitud } = useCarga(
    () => (solicitudId ? apiSolicitudes.obtener(solicitudId) : Promise.resolve(null)),
    [solicitudId],
  );
  const { datos, cargando, error, recargar } = useCarga(
    () => apiM365.archivos(ruta.join('/')),
    [ruta.join('/')],
  );

  // Al cambiar de solicitud o volver a la raíz, la ruta anterior no se conserva.
  useEffect(() => {
    setRuta([]);
  }, [solicitudId]);

  // Si se llega desde una ficha, abre la carpeta vinculada.
  useEffect(() => {
    if (!solicitud?.sharepointFolderPath) return;
    setRuta(solicitud.sharepointFolderPath.split('/').filter(Boolean));
  }, [solicitud?.sharepointFolderPath]);

  return (
    <>
      <PageHeader
        title="Archivos"
        subtitle="Biblioteca de Reclutamiento en SharePoint. Las carpetas y archivos son los reales de Microsoft 365."
      />
      <p className="mb-4 text-[12px] text-muted">
        Para subir un CV, entrevista o informe, abre la ficha de la solicitud y usa “Subir”.
      </p>
      <nav aria-label="Ruta de carpetas" className="mb-4 flex flex-wrap items-center gap-1 text-[13px]">
        {migas(ruta).map((m, i, todas) => (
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
          {error} <button className="underline" onClick={() => void recargar()}>Reintentar</button>
        </Alert>
      )}
      {errorSolicitud && <Alert tone="err">{errorSolicitud}</Alert>}

      {!error && !errorSolicitud && <Card>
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
                  <p className="mt-0.5 truncate text-[12px] text-muted">
                    {item.esCarpeta ? 'Carpeta de SharePoint' : (item.modificado ? new Date(item.modificado).toLocaleDateString('es-CL') : 'Archivo')}
                  </p>
                </div>
                {item.solicitud && (
                  <div className="hidden items-center gap-2 sm:flex">
                    <Chip tone="proceso">{item.solicitud.etapaPlanner}</Chip>
                    <Link to={`/solicitudes/${item.solicitud.id}`} className="text-[12px] underline">
                      {item.solicitud.candidatoNombre} · {item.solicitud.cargo}
                    </Link>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </Card>}
    </>
  );
}
