import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderEn } from '../test/utils';
import { VACANTES } from '../lib/vacantes';
import { LandingPage } from './LandingPage';

describe('LandingPage', () => {
  it('muestra el hero y el llamado a postular', () => {
    renderEn(<LandingPage />, { ruta: '/' });
    expect(screen.getByRole('heading', { name: /Trabaja donde nace/ })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Postular ahora' })).toHaveAttribute('href', '/postular');
  });

  it('muestra las vacantes abiertas', () => {
    renderEn(<LandingPage />, { ruta: '/' });
    expect(screen.getByRole('heading', { name: 'Vacantes vigentes.' })).toBeInTheDocument();
    expect(screen.getAllByRole('link', { name: 'Postular aquí' })).toHaveLength(VACANTES.length);
  });

  it('explica el proceso de postulación', () => {
    renderEn(<LandingPage />, { ruta: '/' });
    expect(screen.getByRole('heading', { name: 'Un proceso claro, de principio a fin.' })).toBeInTheDocument();
    expect(screen.getByText('Revisión')).toBeInTheDocument();
  });

  it('enlaza al acceso interno', () => {
    renderEn(<LandingPage />, { ruta: '/' });
    expect(screen.getAllByRole('link', { name: 'Acceso interno' })[0]).toHaveAttribute('href', '/login');
  });

  it('sirve imágenes WebP con dimensiones y srcset', () => {
    const { container } = renderEn(<LandingPage />, { ruta: '/' });
    const hero = screen.getByAltText('Persona preparando salmón en una cocina');

    expect(hero).toHaveAttribute('width', '1707');
    expect(hero).toHaveAttribute('height', '2560');
    expect(container.querySelector('source[srcset*="personaconsalmonvertical-800.webp"]')).not.toBeNull();
  });
});
