// Paneles de solo lectura que muestran datos reales de Microsoft 365 dentro
// de las pantallas existentes: Planner, Archivos y reuniones de Teams.
import { useState, type FormEvent } from 'react';
import { apiM365 } from '../../api/m365';
import { Button, Card, CardTitle, Empty, Input } from '../ui';
import { puede, useSesion } from '../../context/SesionContext';
import type { TareaM365 } from '../../lib/types';
import { useCarga } from '../../lib/useCarga';

function fecha(valor: string | null): string {
  if (!valor) return '—';
  const d = new Date(valor);
  return Number.isNaN(d.getTime()) ? valor.slice(0, 10) : d.toLocaleDateString('es-CL');
}

function fechaHora(valor: string): string {
  const d = new Date(valor);
  return Number.isNaN(d.getTime()) ? valor : d.toLocaleString('es-CL', { dateStyle: 'short', timeStyle: 'short' });
}

function peso(bytes: number | null): string {
  if (bytes === null) return '—';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

// Tareas reales del plan de Planner, agrupadas por bucket.
export function PanelPlannerM365() {
  const { usuario } = useSesion();
  const puedeVer = usuario ? puede(usuario.rol, 'verM365') : false;
  const tareas = useCarga(() => (puedeVer ? apiM365.tareas() : Promise.resolve([])), [puedeVer]);

  if (!puedeVer) return null;

  const porBucket = new Map<string, TareaM365[]>();
  for (const tarea of tareas.datos ?? []) {
    const lista = porBucket.get(tarea.bucketNombre) ?? [];
    lista.push(tarea);
    porBucket.set(tarea.bucketNombre, lista);
  }

  return (
    <Card>
      <CardTitle title="Microsoft Planner" description="Tareas reales del plan de Planner, de solo lectura." />
      {tareas.cargando ? (
        <p className="text-sm text-muted">Cargando tareas…</p>
      ) : tareas.error ? (
        <p className="text-sm text-muted">{tareas.error}</p>
      ) : porBucket.size === 0 ? (
        <Empty>No hay tareas en el plan de Planner.</Empty>
      ) : (
        <div className="flex flex-col gap-3">
          {[...porBucket.entries()].map(([bucket, lista]) => (
            <div key={bucket}>
              <p className="mb-1 text-[12px] font-semibold text-muted">{bucket}</p>
              <ul className="divide-y divide-line">
                {lista.map((tarea) => (
                  <li key={tarea.id} className="flex items-center justify-between gap-3 py-2 first:pt-0 last:pb-0">
                    <span className="min-w-0 truncate text-[13px] text-ink">{tarea.titulo}</span>
                    <a href={tarea.url} target="_blank" rel="noreferrer" className="shrink-0 text-[12px] font-medium text-ink underline underline-offset-4">
                      Abrir
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      )}
    </Card>
  );
}

// Archivos de la biblioteca de SharePoint (solo lectura).
export function PanelSharePointM365() {
  const { usuario } = useSesion();
  const puedeVer = usuario ? puede(usuario.rol, 'verM365') : false;
  const [ruta, setRuta] = useState('');
  const [rutaAplicada, setRutaAplicada] = useState('');
  const items = useCarga(() => (puedeVer ? apiM365.items(rutaAplicada) : Promise.resolve([])), [puedeVer, rutaAplicada]);

  if (!puedeVer) return null;

  function abrir(evento: FormEvent) {
    evento.preventDefault();
    setRutaAplicada(ruta);
  }

  return (
    <Card>
      <CardTitle title="SharePoint" description="Archivos de la biblioteca de Reclutamiento." />
      <form onSubmit={abrir} className="mb-4 flex flex-wrap gap-2">
        <Input
          aria-label="Ruta de SharePoint"
          value={ruta}
          onChange={(e) => setRuta(e.target.value)}
          placeholder="Carpeta (vacío = raíz)"
          className="max-w-md"
        />
        <Button type="submit" sm variant="ghost">
          Ver carpeta
        </Button>
      </form>
      {items.cargando ? (
        <p className="text-sm text-muted">Cargando archivos…</p>
      ) : items.error ? (
        <p className="text-sm text-muted">{items.error}</p>
      ) : !items.datos?.length ? (
        <Empty>No hay archivos en esta carpeta.</Empty>
      ) : (
        <ul className="divide-y divide-line">
          {items.datos.map((item) => (
            <li key={item.id} className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
              <div className="flex min-w-0 items-center gap-2.5">
                <span className="material-symbols-rounded text-[20px] text-muted" aria-hidden>
                  {item.esCarpeta ? 'folder' : 'description'}
                </span>
                <div className="min-w-0">
                  <p className="truncate text-[13px] font-medium text-ink">{item.nombre}</p>
                  <p className="text-[12px] text-muted">
                    {item.esCarpeta ? 'Carpeta' : peso(item.tamano)} · {fecha(item.modificado)}
                  </p>
                </div>
              </div>
              {item.url && (
                <a href={item.url} target="_blank" rel="noreferrer" className="text-[12px] font-medium text-ink underline underline-offset-4">
                  Abrir
                </a>
              )}
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

// Reuniones de Teams del organizador (solo lectura).
export function PanelTeamsM365() {
  const { usuario } = useSesion();
  const puedeVer = usuario ? puede(usuario.rol, 'verM365') : false;
  const reuniones = useCarga(() => (puedeVer ? apiM365.reuniones() : Promise.resolve([])), [puedeVer]);

  if (!puedeVer) return null;

  return (
    <Card>
      <CardTitle title="Reuniones de Teams" description="Reuniones con enlace de Teams del organizador." />
      {reuniones.cargando ? (
        <p className="text-sm text-muted">Cargando reuniones…</p>
      ) : reuniones.error ? (
        <p className="text-sm text-muted">{reuniones.error}</p>
      ) : !reuniones.datos?.length ? (
        <Empty>No hay reuniones de Teams en el rango consultado.</Empty>
      ) : (
        <ul className="divide-y divide-line">
          {reuniones.datos.map((reunion) => (
            <li key={reunion.id} className="flex flex-wrap items-start justify-between gap-3 py-3 first:pt-0 last:pb-0">
              <div className="min-w-0">
                <p className="text-[13px] font-medium text-ink">{reunion.asunto}</p>
                <p className="mt-0.5 text-[12px] text-muted">
                  {fechaHora(reunion.inicio)} · {fechaHora(reunion.fin)}
                </p>
              </div>
              <div className="flex flex-wrap gap-3">
                {reunion.urlReunion && (
                  <a href={reunion.urlReunion} target="_blank" rel="noreferrer" className="text-[12px] font-medium text-ink underline underline-offset-4">
                    Entrar a Teams
                  </a>
                )}
                {reunion.urlWeb && (
                  <a href={reunion.urlWeb} target="_blank" rel="noreferrer" className="text-[12px] font-medium text-ink underline underline-offset-4">
                    Ver en Outlook
                  </a>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
