import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { App } from './App';
import { SesionProvider } from './context/SesionContext';
import type { Rol } from './lib/types';
import { usuarioCon } from './test/utils';

vi.mock('./api/solicitudes', () => ({ apiSolicitudes: { listar: vi.fn().mockResolvedValue([]) } }));
vi.mock('./api/usuarios', () => ({ apiUsuarios: { listar: vi.fn().mockResolvedValue([]) } }));
vi.mock('./api/candidatos', () => ({ apiCandidatos: { listar: vi.fn().mockResolvedValue([]), obtener: vi.fn(), crear: vi.fn(), actualizar: vi.fn() } }));
vi.mock('./api/auth', () => ({ apiAuth: { login: vi.fn() } }));

function renderApp(ruta: string, rol: Rol = 'admin') {
  return render(
    <MemoryRouter initialEntries={[ruta]}>
      <SesionProvider usuario={usuarioCon(rol)}>
        <App />
      </SesionProvider>
    </MemoryRouter>,
  );
}

describe('App', () => {
  it.each([
    ['/', 'Inicio'],
    ['/candidatos', 'Candidatos'],
    ['/candidatos/nuevo', 'Registrar candidato'],
    ['/solicitudes', 'Solicitudes de evaluación'],
  ])('la ruta %s muestra "%s"', async (ruta, titulo) => {
    renderApp(ruta);
    expect(await screen.findByRole('heading', { name: titulo, level: 1 })).toBeInTheDocument();
  });

  it('muestra 404 para rutas desconocidas', () => {
    renderApp('/no-existe');
    expect(screen.getByText('Página no encontrada.')).toBeInTheDocument();
  });

  it('sin sesión redirige al login', async () => {
    render(
      <MemoryRouter initialEntries={['/']}>
        <SesionProvider>
          <App />
        </SesionProvider>
      </MemoryRouter>,
    );
    expect(await screen.findByRole('heading', { name: 'Ingreso' })).toBeInTheDocument();
  });

  it('permite cerrar sesión', async () => {
    renderApp('/');
    await userEvent.click(screen.getAllByRole('button', { name: 'Cerrar sesión' })[0]);
    expect(await screen.findByRole('heading', { name: 'Ingreso' })).toBeInTheDocument();
  });

  it('oculta "Nueva solicitud" a quien no puede crear', () => {
    renderApp('/', 'jefatura');
    expect(screen.queryByRole('button', { name: '+ Nueva solicitud' })).not.toBeInTheDocument();
    renderApp('/', 'analista');
    expect(screen.getByRole('button', { name: '+ Nueva solicitud' })).toBeInTheDocument();
  });
});
