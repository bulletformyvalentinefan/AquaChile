// Menú de acciones accesible para filas, cabecera y "Nuevo chat".
import { useEffect, useRef, useState, type ReactNode } from 'react';

export interface ItemMenuAccion {
  etiqueta: string;
  icono?: string;
  peligro?: boolean;
  onClick: () => void;
}

export function MenuAcciones({
  trigger,
  items,
  ariaLabel,
  align = 'right',
  triggerClassName = '',
  className = '',
}: {
  trigger: ReactNode;
  items: ItemMenuAccion[];
  ariaLabel: string;
  align?: 'left' | 'right';
  triggerClassName?: string;
  className?: string;
}) {
  const [abierto, setAbierto] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!abierto) return;
    const fuera = (event: MouseEvent) => {
      if (!ref.current?.contains(event.target as Node)) setAbierto(false);
    };
    const tecla = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setAbierto(false);
    };
    document.addEventListener('mousedown', fuera);
    document.addEventListener('keydown', tecla);
    return () => {
      document.removeEventListener('mousedown', fuera);
      document.removeEventListener('keydown', tecla);
    };
  }, [abierto]);

  return (
    <div ref={ref} className={`relative ${className}`} onClick={(event) => event.stopPropagation()}>
      <button
        type="button"
        aria-label={ariaLabel}
        title={ariaLabel}
        aria-haspopup="menu"
        aria-expanded={abierto}
        onClick={() => setAbierto((valor) => !valor)}
        className={
          triggerClassName ||
          'flex h-8 w-8 items-center justify-center rounded-md text-muted transition hover:bg-surface hover:text-ink'
        }
      >
        {trigger}
      </button>
      {abierto && (
        <div
          role="menu"
          className={`absolute z-30 mt-1 w-48 overflow-hidden rounded-lg border border-line bg-paper py-1 shadow-xl ${
            align === 'left' ? 'left-0' : 'right-0'
          }`}
        >
          {items.map((item) => (
            <button
              key={item.etiqueta}
              type="button"
              role="menuitem"
              onClick={() => {
                setAbierto(false);
                item.onClick();
              }}
              className={`flex w-full items-center gap-2 px-3 py-2 text-left text-[12px] transition ${
                item.peligro ? 'text-danger hover:bg-danger-bg' : 'text-ink hover:bg-surface'
              }`}
            >
              {item.icono && (
                <span className="material-symbols-rounded text-[16px]" aria-hidden>
                  {item.icono}
                </span>
              )}
              {item.etiqueta}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
