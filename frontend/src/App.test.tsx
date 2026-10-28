import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { App } from './App';
import { SesionProvider } from './context/SesionContext';
import type { Rol } from './lib/types';
import { usuarioCon } from './test/utils';

vi.mock('./api/solicitudes', () => ({ apiSolicitudes: { listar: vi.fn().mockResolvedValue([]) } }));
vi.mock('./api/usuarios', () => ({ apiUsuarios: { listar: vi.fn().mockResolvedValue([]) } }));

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

  it('oculta "Nueva solicitud" a quien no puede crear', () => {
    renderApp('/', 'jefatura');
    expect(screen.queryByRole('button', { name: '+ Nueva solicitud' })).not.toBeInTheDocument();
    renderApp('/', 'analista');
    expect(screen.getByRole('button', { name: '+ Nueva solicitud' })).toBeInTheDocument();
  });
});
