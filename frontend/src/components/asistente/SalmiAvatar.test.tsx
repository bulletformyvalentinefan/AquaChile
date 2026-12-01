import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { SalmiAvatar } from './SalmiAvatar';

describe('SalmiAvatar', () => {
  it('usa el pescado y mantiene el nombre accesible', () => {
    render(<SalmiAvatar size={40} />);
    const img = screen.getByRole('img', { name: 'Salmi, asistente de AquaChile' });
    expect(img).toHaveAttribute('src', '/img/pez.svg');
    expect(img).toHaveAttribute('width', '40');
    expect(img).toHaveAttribute('height', '40');
  });
});
