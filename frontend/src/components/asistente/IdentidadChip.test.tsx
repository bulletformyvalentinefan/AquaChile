import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { IdentidadChip } from './IdentidadChip';
import type { IdentidadAsistente } from '../../lib/tiposAsistente';

const identidad: IdentidadAsistente = {
  id: 'u1',
  nombre: 'Ana Morales',
  correo: 'ana@demo.cl',
  rol: 'analista',
  alcance: 'Reclutamiento',
  herramientas: ['ver_ficha', 'buscar_persona'],
};

describe('IdentidadChip', () => {
  it('muestra nombre, rol y el tooltip de identidad', () => {
    render(<IdentidadChip identidad={identidad} />);
    expect(screen.getByText('Ana Morales')).toBeInTheDocument();
    expect(screen.getByText('analista')).toBeInTheDocument();
    expect(screen.getByTitle('Tu identidad en el dashboard')).toBeInTheDocument();
  });

  it('tolera una identidad sin nombre ni rol', () => {
    render(<IdentidadChip identidad={{ ...identidad, nombre: '', rol: '' }} />);
    expect(screen.getByText('Sin nombre')).toBeInTheDocument();
    expect(screen.getByText('Sin rol')).toBeInTheDocument();
  });
});
