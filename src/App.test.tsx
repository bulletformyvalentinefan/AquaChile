import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { App } from './App';
import { crearRepositorioLocal } from './lib/repositorio';
import { SolicitudesProvider } from './lib/SolicitudesContext';
import { storageEnMemoria } from './test/utils';

function renderApp(ruta = '/') {
  return render(
    <MemoryRouter initialEntries={[ruta]}>
      <SolicitudesProvider repositorio={crearRepositorioLocal(storageEnMemoria())}>
        <App />
      </SolicitudesProvider>
    </MemoryRouter>,
  );
}

describe('App', () => {
  it('muestra el inicio con KPI por estado y modo local', async () => {
    renderApp();
    expect(await screen.findByRole('heading', { name: 'Inicio' })).toBeInTheDocument();
    expect(screen.getByText('Datos locales de ejemplo')).toBeInTheDocument();
    expect((await screen.findAllByText('Felipe Contreras')).length).toBeGreaterThan(0);
  });

  it('navega desde el menú lateral', async () => {
    renderApp();
    const menu = screen.getByRole('navigation', { name: 'Principal' });
    await userEvent.click(menu.querySelector('a[href="/planner"]')!);
    expect(await screen.findByRole('heading', { name: 'Planner' })).toBeInTheDocument();
  });

  it('el buscador global lleva a la bandeja filtrada', async () => {
    renderApp();
    await screen.findByRole('heading', { name: 'Inicio' });
    await userEvent.type(screen.getByLabelText('Buscar solicitudes'), 'Rivas{Enter}');
    expect(await screen.findByRole('heading', { name: 'Bandeja de solicitudes' })).toBeInTheDocument();
    expect(screen.getByText('1 de 7 solicitudes')).toBeInTheDocument();
  });

  it('muestra 404 para rutas desconocidas', () => {
    renderApp('/no-existe');
    expect(screen.getByText('Página no encontrada.')).toBeInTheDocument();
  });
});
