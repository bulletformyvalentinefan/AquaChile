import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { App } from './App';
import { SesionProvider } from './context/SesionContext';
import { usuarioCon } from './test/utils';

vi.mock('./api/dashboard', () => ({ apiDashboard: { obtener: vi.fn().mockResolvedValue({ totalCandidatos: 0, pendientes: 0, enProceso: 0, finalizadas: 0 }) } }));
vi.mock('./api/solicitudes', () => ({ apiSolicitudes: { listar: vi.fn().mockResolvedValue([]) } }));

function renderApp(ruta: string, conSesion = false) {
  return render(
    <MemoryRouter initialEntries={[ruta]}>
      <SesionProvider usuario={conSesion ? usuarioCon('admin') : undefined}>
        <App />
      </SesionProvider>
    </MemoryRouter>,
  );
}

describe('App', () => {
  it('abre la landing pública', () => {
    renderApp('/');
    expect(screen.getByRole('heading', { name: /Explora una demo/ })).toBeInTheDocument();
  });

  it('abre el formulario público', () => {
    renderApp('/postular');
    expect(screen.getByRole('heading', { name: 'Prueba una postulación ficticia.' })).toBeInTheDocument();
  });

  it('redirige al login sin sesión', async () => {
    renderApp('/panel');
    expect(await screen.findByRole('heading', { name: 'Acceso interno' })).toBeInTheDocument();
  });

  it('abre el panel con sesión', async () => {
    renderApp('/panel', true);
    expect(await screen.findByRole('heading', { name: 'Inicio' })).toBeInTheDocument();
    expect(screen.getByText(/No es un sistema oficial de AquaChile/)).toBeInTheDocument();
  });

  it('muestra un 404 público sin enviar al login', async () => {
    renderApp('/vacante');
    expect(await screen.findByRole('heading', { name: 'Página no encontrada' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Acceso interno' })).not.toBeInTheDocument();
  });
});
