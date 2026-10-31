import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderEn } from '../test/utils';
import { LandingPage } from './LandingPage';

describe('LandingPage', () => {
  it('muestra el hero y el llamado a postular', () => {
    renderEn(<LandingPage />, { ruta: '/' });
    expect(screen.getByRole('heading', { name: /Crece donde nace/ })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Postula ahora' })).toHaveAttribute('href', '/postular');
  });

  it('muestra las vacantes abiertas', () => {
    renderEn(<LandingPage />, { ruta: '/' });
    expect(screen.getByRole('heading', { name: 'Vacantes abiertas.' })).toBeInTheDocument();
    expect(screen.getAllByRole('link', { name: /Postular a este cargo/ })).toHaveLength(4);
  });

  it('explica el proceso de postulación', () => {
    renderEn(<LandingPage />, { ruta: '/' });
    expect(screen.getByRole('heading', { name: 'Un proceso claro, de principio a fin.' })).toBeInTheDocument();
    expect(screen.getByText('Revisión')).toBeInTheDocument();
  });

  it('enlaza al acceso interno', () => {
    renderEn(<LandingPage />, { ruta: '/' });
    expect(screen.getByRole('link', { name: 'Acceso interno' })).toHaveAttribute('href', '/login');
  });
});
