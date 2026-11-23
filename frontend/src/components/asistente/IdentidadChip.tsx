// Identidad compacta del usuario que conversa con Salmi.
import { Avatar } from '../ui';
import type { IdentidadAsistente } from '../../lib/tiposAsistente';

export function IdentidadChip({ identidad }: { identidad: IdentidadAsistente }) {
  return (
    <span
      className="inline-flex max-w-full items-center gap-2 rounded-full border border-line bg-paper py-0.5 pl-0.5 pr-2"
      title="Tu identidad en el dashboard"
    >
      <Avatar name={identidad.nombre || identidad.correo || '?'} size={24} />
      <span className="min-w-0 leading-tight">
        <span className="block max-w-[160px] truncate text-[12px] font-medium text-ink">
          {identidad.nombre || 'Sin nombre'}
        </span>
        <span className="block max-w-[160px] truncate text-[10px] text-muted">
          {identidad.rol || 'Sin rol'}
        </span>
      </span>
    </span>
  );
}
