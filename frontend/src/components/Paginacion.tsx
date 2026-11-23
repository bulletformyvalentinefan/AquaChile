import { Button } from './ui';

export const TAMANO_PAGINA = 50;

export function offsetValido(valor: string | null): number {
  const numero = Number(valor);
  return Number.isInteger(numero) && numero >= 0 && numero <= 2147483647 ? numero : 0;
}

export function Paginacion({ offset, cantidad, cargando, cambiar }: {
  offset: number; cantidad: number; cargando: boolean; cambiar: (offset: number) => void;
}) {
  return <nav aria-label="Paginación" className="flex items-center justify-between gap-3 my-4">
    <Button variant="ghost" disabled={cargando || offset === 0} onClick={() => cambiar(Math.max(0, offset - TAMANO_PAGINA))}>Anterior</Button>
    <span aria-live="polite">{cargando ? 'Cargando…' : cantidad ? `${offset + 1}–${offset + cantidad}` : 'Sin resultados en esta página'}</span>
    <Button variant="ghost" disabled={cargando || cantidad < TAMANO_PAGINA} onClick={() => cambiar(offset + TAMANO_PAGINA)}>Siguiente</Button>
  </nav>;
}
