import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { App } from './App';
import { SesionProvider } from './context/SesionContext';
import type { Rol } from './lib/types';
import { usuarioCon } from './test/utils';

vi.mock('./api/dashboard', () => ({
  apiDashboard: {
    obtener: vi.fn().mockResolvedValue({
      alcance: 'global',
      indicadores: {
        nuevasPostulaciones: 0,
        sinResponsable: 0,
        entrevistasHoy: 0,
        estancadas: 0,
        confirmacionesPendientes: 0,
        cargosNuevos: [],
      },
    }),
  },
}));
vi.mock('./api/postulaciones', () => ({ apiPostulaciones: { listar: vi.fn().mockResolvedValue([]) } }));
vi.mock('./api/solicitudes', () => ({ apiSolicitudes: { listar: vi.fn().mockResolvedValue([]) } }));

function renderApp(ruta: string, rol?: Rol) {
  return render(
    <MemoryRouter initialEntries={[ruta]}>
      <SesionProvider usuario={rol ? usuarioCon(rol) : undefined}>
        <App />
      </SesionProvider>
    </MemoryRouter>,
  );
}

describe('App', () => {
  it('abre la landing pública', () => {
    renderApp('/');
    expect(screen.getByRole('heading', { name: /Trabaja donde nace el sur/ })).toBeInTheDocument();
  });

  it('abre el formulario público', () => {
    renderApp('/postular');
    expect(screen.getByRole('heading', { name: 'Postula a una oportunidad.' })).toBeInTheDocument();
  });

  it('redirige al login sin sesión', async () => {
    renderApp('/panel');
    expect(await screen.findByRole('heading', { name: 'Acceso Interno' })).toBeInTheDocument();
  });

  it('abre el panel con sesión', async () => {
    renderApp('/panel', 'admin');
    expect(await screen.findByRole('heading', { name: 'Panel De Control' })).toBeInTheDocument();
  });

  it('bloquea rutas y oculta el menú según el rol', async () => {
    renderApp('/planner', 'jefatura');
    expect(await screen.findByText('No tienes permisos para ver esta sección.')).toBeInTheDocument();
    expect(screen.queryAllByRole('link', { name: 'Candidatos' })).toHaveLength(0);
    expect(screen.queryAllByRole('link', { name: 'Planner' })).toHaveLength(0);
    expect(screen.getAllByRole('link', { name: 'Requisiciones' }).length).toBeGreaterThan(0);
  });

  it('el evaluador ve Planner y Solicitudes, pero no Candidatos', () => {
    renderApp('/panel', 'evaluador');
    expect(screen.getAllByRole('link', { name: 'Planner' }).length).toBeGreaterThan(0);
    expect(screen.getAllByRole('link', { name: 'Solicitudes' }).length).toBeGreaterThan(0);
    expect(screen.queryAllByRole('link', { name: 'Candidatos' })).toHaveLength(0);
  });

  it('muestra un 404 público sin enviar al login', async () => {
    renderApp('/vacante');
    expect(await screen.findByRole('heading', { name: 'Página no encontrada' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Acceso Interno' })).not.toBeInTheDocument();
  });
});
