import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { VACANTES } from '../lib/vacantes';
import { renderEn } from '../test/utils';
import { LandingPage } from './LandingPage';

describe('LandingPage', () => {

  it('muestra el mensaje principal y el acceso al formulario', () => {
    renderEn(<LandingPage />, { ruta: '/' });
    expect(screen.getByRole('heading', { name: 'Trabaja donde nace el sur.' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Postular ahora/ })).toHaveAttribute('href', '/postular');
  });

  it('presenta las secciones de la empresa y las vacantes', () => {
    renderEn(<LandingPage />, { ruta: '/' });
    expect(screen.getByRole('heading', { name: 'Nacimos en el sur y crecemos con su gente.' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Vacantes vigentes.' })).toBeInTheDocument();
  });

  it('enlaza cada vacante al formulario y al portal de empleos', () => {
    renderEn(<LandingPage />, { ruta: '/' });
    expect(screen.getAllByRole('link', { name: 'Postular aquí' })).toHaveLength(VACANTES.length);
    expect(screen.getAllByRole('link', { name: 'Ver oferta ↗' })).toHaveLength(VACANTES.length);
  });

  it('advierte que es una demostración con datos ficticios', () => {
    renderEn(<LandingPage />, { ruta: '/' });
    expect(screen.getByRole('note')).toHaveTextContent('No envíes datos personales reales');
  });

  it('mantiene el acceso interno', () => {
    renderEn(<LandingPage />, { ruta: '/' });
    expect(screen.getAllByRole('link', { name: 'Acceso interno' })[0]).toHaveAttribute('href', '/login');
  });
});
