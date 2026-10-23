import { useEffect, useRef, type ReactNode } from 'react';

export function Dialog({ titleId, onClose, children }: { titleId: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = ref.current!;
    const anterior = document.activeElement;
    const overflow = document.body.style.overflow;
    // El dialog nativo mantiene el teclado dentro y bloquea el fondo.
    dialog.showModal();
    document.body.style.overflow = 'hidden';
    return () => {
      dialog.close();
      document.body.style.overflow = overflow;
      if (anterior instanceof HTMLElement && anterior.isConnected) anterior.focus();
    };
  }, []);

  return <dialog ref={ref} aria-labelledby={titleId} aria-modal="true"
    onCancel={(event) => { event.preventDefault(); onClose(); }}
    onClick={(event) => {
      if (event.target !== event.currentTarget) return;
      const rect = event.currentTarget.getBoundingClientRect();
      if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) onClose();
    }}
    className="fixed inset-0 m-0 ml-auto w-[min(620px,96vw)] h-dvh max-h-none max-w-none bg-paper text-ink p-7 overflow-y-auto border-l border-line rounded-tl-2xl backdrop:bg-ink/40">
    {children}
  </dialog>;
}
