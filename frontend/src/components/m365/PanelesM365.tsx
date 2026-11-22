// Vistas de solo lectura con datos reales de Microsoft 365 dentro de las
// pantallas del producto. Usan el mismo lenguaje visual del tablero y del
// navegador de archivos: tarjetas, chips, iconos y filas clicables.
import { apiM365 } from '../../api/m365';
import { puede, useSesion } from '../../context/SesionContext';
import type { ReunionM365, TareaM365 } from '../../lib/types';
import { useCarga } from '../../lib/useCarga';
import { Chip, Empty } from '../ui';

function aFecha(valor: string | null): Date | null {
  if (!valor) return null;
  const d = new Date(valor);
  return Number.isNaN(d.getTime()) ? null : d;
}

function fecha(valor: string | null): string {
  const d = aFecha(valor);
  return d ? d.toLocaleDateString('es-CL', { day: '2-digit', month: 'short', year: 'numeric' }) : '—';
}

function hora(valor: string): string {
  const d = aFecha(valor);
  return d ? d.toLocaleTimeString('es-CL', { hour: '2-digit', minute: '2-digit', hour12: false }) : valor;
}

function diaYMes(valor: string): { dia: string; mes: string } {
  const d = aFecha(valor);
  if (!d) return { dia: '—', mes: '' };
  return {
    dia: d.toLocaleDateString('es-CL', { day: '2-digit' }),
    mes: d.toLocaleDateString('es-CL', { month: 'short' }).replace('.', '').toUpperCase(),
  };
}

function peso(bytes: number | null): string {
  if (bytes === null) return '—';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

// Aviso discreto solo para administradores: el resto de los roles no debe ver
// errores de configuración de Microsoft Graph en medio de su trabajo.
function AvisoGraph({ mensaje, recargar }: { mensaje: string; recargar: () => void }) {
  return (
    <p className="text-[12px] text-muted">
      {mensaje}{' '}
      <button type="button" className="underline underline-offset-2 hover:text-ink" onClick={recargar}>
        Reintentar
      </button>
    </p>
  );
}

// Próximas entrevistas con enlace de Teams del organizador.
export function AgendaTeamsM365() {
  const { usuario } = useSesion();
  const puedeVer = usuario ? puede(usuario.rol, 'verM365') : false;
  const esAdmin = usuario?.rol === 'admin';
  const reuniones = useCarga(() => (puedeVer ? apiM365.reuniones() : Promise.resolve([])), [puedeVer]);

  if (!puedeVer || reuniones.cargando) return null;

  const ahora = Date.now();
  const proximas = (reuniones.datos ?? [])
    .filter((reunion) => (aFecha(reunion.fin)?.getTime() ?? 0) >= ahora)
    .sort((a, b) => a.inicio.localeCompare(b.inicio));

  const encabezado = (
    <div className="mb-2 flex flex-wrap items-center gap-2">
      <h2 className="titulo text-[15px] font-semibold leading-tight tracking-[-0.01em] text-ink">
        Próximas entrevistas
      </h2>
      <Chip tone="exito">Microsoft Teams</Chip>
    </div>
  );

  if (reuniones.error) {
    return esAdmin ? (
      <section aria-label="Próximas entrevistas" className="mb-5">
        {encabezado}
        <AvisoGraph mensaje={reuniones.error} recargar={reuniones.recargar} />
      </section>
    ) : null;
  }

  if (proximas.length === 0) return null;

  return (
    <section aria-label="Próximas entrevistas" className="mb-5">
      {encabezado}
      <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
        {proximas.map((reunion) => (
          <ReunionTeams key={reunion.id} reunion={reunion} />
        ))}
      </div>
    </section>
  );
}

// Tarjeta de reunión con el mismo peso visual que las tarjetas del tablero.
function ReunionTeams({ reunion }: { reunion: ReunionM365 }) {
  const { dia, mes } = diaYMes(reunion.inicio);

  return (
    <article className="flex items-center gap-3 rounded-xl border border-line bg-paper px-3.5 py-3 shadow-sm">
      <div className="grid h-11 w-11 flex-shrink-0 place-items-center rounded-lg border border-line bg-surface leading-none">
        <span className="text-[15px] font-semibold tabular-nums text-ink">{dia}</span>
        <span className="mt-0.5 text-[9px] font-semibold tracking-[0.08em] text-muted">{mes}</span>
      </div>
      <div className="min-w-0 flex-1">
        <p className="truncate text-[13px] font-medium text-ink" title={reunion.asunto}>
          {reunion.asunto}
        </p>
        <p className="mt-0.5 text-[12px] tabular-nums text-muted">
          {hora(reunion.inicio)}–{hora(reunion.fin)} · {fecha(reunion.inicio)}
        </p>
      </div>
      {reunion.urlReunion && (
        <a
          href={reunion.urlReunion}
          target="_blank"
          rel="noreferrer"
          aria-label={`Entrar a ${reunion.asunto}`}
          className="inline-flex h-8 shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-[10px] border-[1.5px] border-ink bg-paper px-3 text-[12px] font-medium text-ink transition hover:bg-surface"
        >
          <span className="material-symbols-rounded text-[16px]" aria-hidden>
            videocam
          </span>
          Entrar
        </a>
      )}
    </article>
  );
}

// Tareas reales del plan de Microsoft Planner, agrupadas por bucket.
export function PlanPlannerM365() {
  const { usuario } = useSesion();
  const puedeVer = usuario ? puede(usuario.rol, 'verM365') : false;
  const esAdmin = usuario?.rol === 'admin';
  const tareas = useCarga(() => (puedeVer ? apiM365.tareas() : Promise.resolve([])), [puedeVer]);

  if (!puedeVer || tareas.cargando) return null;

  const porBucket = new Map<string, TareaM365[]>();
  for (const tarea of tareas.datos ?? []) {
    const lista = porBucket.get(tarea.bucketNombre) ?? [];
    lista.push(tarea);
    porBucket.set(tarea.bucketNombre, lista);
  }
  const buckets = [...porBucket.entries()].sort(([a], [b]) => a.localeCompare(b, 'es'));
  for (const [, lista] of buckets) {
    lista.sort((a, b) => {
      if (!a.vencimiento) return b.vencimiento ? 1 : 0;
      if (!b.vencimiento) return -1;
      return a.vencimiento.localeCompare(b.vencimiento);
    });
  }

  const encabezado = (
    <div className="mb-3 flex flex-wrap items-end justify-between gap-3 border-b border-line pb-3">
      <div className="min-w-0">
        <h2 className="titulo text-[15px] font-semibold leading-tight tracking-[-0.01em] text-ink">
          Plan de Microsoft Planner
        </h2>
        <p className="mt-1 text-[12px] leading-relaxed text-muted">
          Tareas reales del plan configurado en Microsoft 365, en solo lectura.
        </p>
      </div>
      <Chip>Solo lectura</Chip>
    </div>
  );

  if (tareas.error) {
    return esAdmin ? (
      <section aria-label="Plan de Microsoft Planner" className="mt-8">
        {encabezado}
        <AvisoGraph mensaje={tareas.error} recargar={tareas.recargar} />
      </section>
    ) : null;
  }

  if (buckets.length === 0) return null;

  return (
    <section aria-label="Plan de Microsoft Planner" className="mt-8">
      {encabezado}
      <div className="grid items-start gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {buckets.map(([bucket, lista]) => (
          <div key={bucket} className="min-w-0 px-2 py-2">
            <div className="mb-1 flex items-center gap-2 text-[13px] font-semibold text-ink">
              <span className="min-w-0 truncate">{bucket}</span>
              <span className="rounded-full border border-line bg-surface px-2 py-0.5 text-[11px] font-medium tabular-nums text-ink">
                {lista.length}
              </span>
            </div>
            <div className="mt-1 space-y-2">
              {lista.map((tarea) => (
                <TarjetaTareaM365 key={tarea.id} tarea={tarea} />
              ))}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

// Tarjeta de tarea de Planner: misma estructura que las del tablero, sin arrastre.
function TarjetaTareaM365({ tarea }: { tarea: TareaM365 }) {
  const completa = tarea.porcentaje >= 100;

  return (
    <a
      href={tarea.url}
      target="_blank"
      rel="noreferrer"
      aria-label={`Abrir ${tarea.titulo} en Microsoft Planner`}
      className={`group flex gap-2.5 rounded-lg border border-l-[3px] bg-paper p-2.5 shadow-sm transition hover:bg-surface focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink ${
        completa ? 'border-line border-l-muted opacity-80' : 'border-line border-l-ink'
      }`}
    >
      <span
        className={`mt-0.5 grid flex-shrink-0 place-items-center rounded-full border-[1.5px] border-ink ${
          completa ? 'bg-ink text-paper' : ''
        }`}
        style={{ width: 18, height: 18 }}
      >
        {completa && <span className="material-symbols-rounded text-[12px]">check</span>}
      </span>
      <div className="min-w-0 flex-1">
        <div className={`text-sm font-semibold break-words ${completa ? 'font-normal text-muted line-through' : ''}`}>
          {tarea.titulo}
        </div>
        {tarea.vencimiento && (
          <div className="mt-1 flex items-center gap-1.5 text-xs tabular-nums text-muted">
            <span className="material-symbols-rounded shrink-0 text-[14px]">event</span>
            <span>{fecha(tarea.vencimiento)}</span>
          </div>
        )}
        <div className="mt-2 flex items-center gap-1.5">
          <Chip tone={completa ? 'exito' : 'neutral'} className="!h-6 !text-[11px]">
            {completa ? 'Completada' : `${tarea.porcentaje}%`}
          </Chip>
        </div>
      </div>
      <span className="material-symbols-rounded shrink-0 text-[16px] text-muted2" aria-hidden>
        open_in_new
      </span>
    </a>
  );
}

// Lista de una carpeta de SharePoint. El estado de la ruta vive en ArchivosPage
// para que el breadcrumb y las carpetas compartan la misma navegación.
export function ListaSharePointM365({
  ruta,
  alEntrar,
}: {
  ruta: string;
  alEntrar: (nombre: string) => void;
}) {
  const { usuario } = useSesion();
  const puedeVer = usuario ? puede(usuario.rol, 'verM365') : false;
  const esAdmin = usuario?.rol === 'admin';
  const items = useCarga(() => (puedeVer ? apiM365.items(ruta) : Promise.resolve([])), [puedeVer, ruta]);

  if (!puedeVer) return null;
  if (items.cargando) return <Empty>Cargando archivos…</Empty>;
  if (items.error) {
    return esAdmin ? <AvisoGraph mensaje={items.error} recargar={items.recargar} /> : null;
  }
  if (!items.datos?.length) return <Empty>No hay archivos en esta carpeta.</Empty>;

  return (
    <div className="flex flex-col gap-2">
      {items.datos.map((item) => {
        const contenido = (
          <>
            <span className="grid h-9 w-9 flex-shrink-0 place-items-center rounded-lg bg-surface text-ink transition group-hover:bg-paper">
              <span className="material-symbols-rounded text-[20px]" aria-hidden>
                {item.esCarpeta ? 'folder' : 'description'}
              </span>
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[13px] font-medium text-ink">{item.nombre}</span>
              <span className="mt-0.5 block truncate text-[12px] text-muted">
                {item.esCarpeta ? 'Carpeta' : peso(item.tamano)} · {fecha(item.modificado)}
              </span>
            </span>
            <span className="material-symbols-rounded text-[18px] text-muted2" aria-hidden>
              {item.esCarpeta ? 'chevron_right' : 'open_in_new'}
            </span>
          </>
        );
        const claseFila =
          'group flex w-full items-center gap-3 rounded-xl border border-line bg-paper px-3.5 py-3 text-left transition hover:border-ink hover:bg-surface';

        if (item.esCarpeta) {
          return (
            <button key={item.id} type="button" className={claseFila} onClick={() => alEntrar(item.nombre)}>
              {contenido}
            </button>
          );
        }
        if (item.url) {
          return (
            <a key={item.id} href={item.url} target="_blank" rel="noreferrer" className={claseFila}>
              {contenido}
            </a>
          );
        }
        return (
          <div key={item.id} className={claseFila}>
            {contenido}
          </div>
        );
      })}
    </div>
  );
}
