// Placeholder para secciones que aún no están implementadas.
import type { ReactNode } from 'react';
import { Card } from './ui-legacy';

export function EnConstruccion({ titulo, children }: { titulo: string; children?: ReactNode }) {
  return (
    <Card className="border-dashed text-center py-10">
      <span className="material-symbols-rounded text-[32px] text-muted2" aria-hidden>
        construction
      </span>
      <h2 className="font-semibold mt-2">{titulo}</h2>
      <p className="text-muted text-[13px] mt-1">Sección en construcción.</p>
      {children && <div className="text-[13px] text-muted mt-3">{children}</div>}
    </Card>
  );
}
