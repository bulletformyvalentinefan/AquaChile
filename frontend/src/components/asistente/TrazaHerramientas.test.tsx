import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { TrazaHerramientas } from './TrazaHerramientas';
import type { TrazaHerramienta } from '../../lib/tiposAsistente';

const trazas: TrazaHerramienta[] = [
  { nombre: 'ver_ficha', estado: 'ok', resumen: 'Ficha de Lucas abierta' },
  { nombre: 'ver_planner', estado: 'error', resumen: 'Workspace no configurado' },
];

describe('TrazaHerramientas', () => {
  it('lista las herramientas, su estado y el contador de errores', () => {
    render(<TrazaHerramientas trazas={trazas} />);

    const resumen = screen.getByText('Herramientas usadas').closest('summary');
    expect(resumen).not.toBeNull();
    expect(within(resumen as HTMLElement).getByText('2')).toBeInTheDocument();
    expect(screen.getByText('1 con error')).toBeInTheDocument();
    expect(screen.getByText('ver_ficha')).toBeInTheDocument();
    expect(screen.getByText('Ficha de Lucas abierta')).toBeInTheDocument();
    expect(screen.getByText('Workspace no configurado')).toBeInTheDocument();
  });

  it('mantiene el detalle colapsado hasta abrirlo', () => {
    render(<TrazaHerramientas trazas={trazas} />);
    const detalle = screen.getByText('Herramientas usadas').closest('details');
    expect(detalle).not.toHaveAttribute('open');
  });

  it('no renderiza nada sin trazas', () => {
    const { container } = render(<TrazaHerramientas trazas={[]} />);
    expect(container).toBeEmptyDOMElement();
  });
});
