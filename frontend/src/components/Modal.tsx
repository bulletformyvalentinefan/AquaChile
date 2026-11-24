// Diálogo modal: se cierra con Escape o clic fuera, enfoca el primer control
// al abrir y devuelve el foco al elemento anterior al desmontarse.
import { useEffect, useId, useRef, type ReactNode } from 'react';

export function Modal({ titulo, cerrar, children }: { titulo: string; cerrar: () => void; children: ReactNode }) {
  const id = useId();
  const panel = useRef<HTMLDivElement>(null);
  const cerrarRef = useRef(cerrar);

  useEffect(() => {
    cerrarRef.current = cerrar;
  }, [cerrar]);

  useEffect(() => {
    const previo = document.activeElement as HTMLElement | null;
    const enfocables = () => Array.from(
      panel.current?.querySelectorAll<HTMLElement>(
        'button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])',
      ) ?? [],
    );
    panel.current?.querySelector<HTMLElement>('button, input, select, textarea, a[href]')?.focus();
    const alPresionar = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        cerrarRef.current();
        return;
      }
      if (e.key !== 'Tab') return;
      const items = enfocables();
      if (!items.length) {
        e.preventDefault();
        return;
      }
      const primero = items[0];
      const ultimo = items[items.length - 1];
      if (e.shiftKey && document.activeElement === primero) {
        e.preventDefault();
        ultimo.focus();
      } else if (!e.shiftKey && document.activeElement === ultimo) {
        e.preventDefault();
        primero.focus();
      }
    };
    window.addEventListener('keydown', alPresionar);
    return () => {
      window.removeEventListener('keydown', alPresionar);
      previo?.focus();
    };
  }, []);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/40 p-4" onMouseDown={cerrar}>
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-labelledby={id}
        className="max-h-[calc(100vh-2rem)] w-full max-w-md overflow-y-auto rounded-xl border border-line bg-paper p-5 shadow-xl"
        onMouseDown={(e) => e.stopPropagation()}
      >
        <h2 id={id} className="text-[15px] font-semibold">{titulo}</h2>
        <div className="mt-4">{children}</div>
      </div>
    </div>
  );
}
