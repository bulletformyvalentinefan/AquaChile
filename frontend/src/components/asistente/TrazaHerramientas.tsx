// Timeline colapsable de las herramientas que usó Salmi en una respuesta.
import type { TrazaHerramienta } from '../../lib/tiposAsistente';

export function TrazaHerramientas({ trazas }: { trazas: TrazaHerramienta[] }) {
  if (!trazas.length) return null;
  const errores = trazas.filter((t) => t.estado === 'error').length;

  return (
    <details className="group mt-2 overflow-hidden rounded-lg border border-line bg-surface">
      <summary className="flex cursor-pointer list-none items-center gap-2 px-2.5 py-2 text-[11px] text-muted [&::-webkit-details-marker]:hidden">
        <span className="material-symbols-rounded text-[16px] text-muted2" aria-hidden>
          build
        </span>
        <span className="font-medium text-ink">Herramientas usadas</span>
        <span className="rounded-full border border-line bg-paper px-1.5 tabular-nums">{trazas.length}</span>
        {errores > 0 && (
          <span className="rounded-full bg-rechazo px-1.5 text-[10px] text-ink">{errores} con error</span>
        )}
        <span
          className="material-symbols-rounded ml-auto text-[16px] transition group-open:rotate-180"
          aria-hidden
        >
          expand_more
        </span>
      </summary>
      <ol className="group-open:animate-panel-in border-t border-line px-2.5 py-2">
        {trazas.map((traza, i) => {
          const ok = traza.estado === 'ok';
          return (
            <li key={`${traza.nombre}-${i}`} className="relative flex gap-2 pb-2 last:pb-0">
              {i < trazas.length - 1 && (
                <span aria-hidden className="absolute bottom-0 left-[8px] top-4 w-px bg-line" />
              )}
              <span
                aria-hidden
                className={`material-symbols-rounded relative z-10 text-[17px] ${ok ? 'text-ink' : 'text-danger'}`}
              >
                {ok ? 'check_circle' : 'error'}
              </span>
              <div className="min-w-0 pt-px">
                <p className="text-[11px] font-medium leading-snug text-ink">{traza.nombre}</p>
                <p className="text-[11px] leading-snug text-muted">{traza.resumen}</p>
              </div>
            </li>
          );
        })}
      </ol>
    </details>
  );
}
