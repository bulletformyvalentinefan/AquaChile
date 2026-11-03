import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderEn } from '../test/utils';
import { VACANTES } from '../lib/vacantes';
import { LandingPage } from './LandingPage';

describe('LandingPage', () => {
  it('distingue la demo del portal oficial y conserva los accesos', () => {
    renderEn(<LandingPage />, { ruta: '/' });
    expect(screen.getByRole('complementary', { name: 'Aviso de proyecto académico' })).toHaveTextContent(/DSY1104.*no portal oficial.*solo datos ficticios.*no ingreses datos personales ni un CV real/);
    expect(screen.getByRole('link', { name: 'portal oficial de empleos de AquaChile' })).toHaveAttribute('href', 'https://trabajos.aquachile.com');
    expect(screen.getByRole('link', { name: 'Probar formulario demo' })).toHaveAttribute('href', '/postular');
    expect(screen.getAllByRole('link', { name: 'Probar con esta vacante' })).toHaveLength(VACANTES.length);
    expect(screen.getAllByRole('link', { name: 'Acceso interno' })[0]).toHaveAttribute('href', '/login');
  });
});
