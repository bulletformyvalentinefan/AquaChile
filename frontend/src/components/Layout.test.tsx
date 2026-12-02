import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { SesionProvider } from '../context/SesionContext';
import type { Rol } from '../lib/types';
import { usuarioCon } from '../test/utils';
import { Layout } from './Layout';

function RutaActual() {
  const { pathname } = useLocation();
  return <p>{pathname}</p>;
}

function renderLayout(ruta: string, rol: Rol = 'admin') {
  return render(
    <MemoryRouter initialEntries={[ruta]}>
      <SesionProvider usuario={usuarioCon(rol)}>
        <Layout>
          <p>contenido</p>
          <RutaActual />
        </Layout>
      </SesionProvider>
    </MemoryRouter>,
  );
}

describe('Layout', () => {
  it('ofrece crear una solicitud desde el listado', () => {
    renderLayout('/solicitudes');
    expect(screen.getByRole('button', { name: 'Nueva solicitud' })).toBeInTheDocument();
  });

  it('no repite el acceso a crear dentro del formulario', () => {
    renderLayout('/solicitudes/nueva');
    expect(screen.queryByRole('button', { name: 'Nueva solicitud' })).not.toBeInTheDocument();
  });

  it('no duplica el buscador en el topbar', () => {
    renderLayout('/solicitudes');
    expect(screen.queryByRole('search')).not.toBeInTheDocument();
  });

  it('abre Salmi desde el menú lateral', async () => {
    renderLayout('/solicitudes');
    await userEvent.click(screen.getAllByRole('link', { name: /Asistente/ })[0]);
    expect(screen.getByText('/asistente')).toBeInTheDocument();
  });

  it('quita banco de talentos y plantillas del menú', () => {
    renderLayout('/solicitudes');
    expect(screen.queryByText('Banco de talentos')).not.toBeInTheDocument();
    expect(screen.queryByText('Plantillas')).not.toBeInTheDocument();
  });

  it('muestra cargos solo a admin y jefatura', () => {
    const { unmount } = renderLayout('/solicitudes', 'admin');
    expect(screen.getAllByText('Cargos').length).toBeGreaterThan(0);
    unmount();

    const { unmount: unmountJefatura } = renderLayout('/solicitudes', 'jefatura');
    expect(screen.getAllByText('Cargos').length).toBeGreaterThan(0);
    unmountJefatura();

    renderLayout('/solicitudes', 'analista');
    expect(screen.queryAllByText('Cargos')).toHaveLength(0);
  });

  it('reserva estadísticas para admin y analista', () => {
    const { unmount } = renderLayout('/panel', 'admin');
    expect(screen.getAllByText('Estadísticas').length).toBeGreaterThan(0);
    unmount();

    const { unmount: unmountAnalista } = renderLayout('/panel', 'analista');
    expect(screen.getAllByText('Estadísticas').length).toBeGreaterThan(0);
    unmountAnalista();

    renderLayout('/panel', 'jefatura');
    expect(screen.queryByText('Estadísticas')).not.toBeInTheDocument();
  });

  it.each([
    ['admin', ['Postulaciones', 'Candidatos', 'Vacantes', 'Solicitudes', 'Planner', 'Estadísticas', 'Archivos', 'Cargos', 'Auditoría', 'Microsoft 365']],
    ['analista', ['Postulaciones', 'Candidatos', 'Vacantes', 'Solicitudes', 'Planner', 'Estadísticas', 'Archivos']],
    ['evaluador', ['Candidatos', 'Solicitudes', 'Planner', 'Archivos']],
    ['jefatura', ['Postulaciones', 'Candidatos', 'Vacantes', 'Solicitudes', 'Planner', 'Archivos', 'Cargos', 'Auditoría']],
  ] as const)('muestra a %s solo sus secciones', (rol, visibles) => {
    renderLayout('/panel', rol);
    for (const label of visibles) {
      expect(screen.getAllByText(label).length, `${rol} debería ver ${label}`).toBeGreaterThan(0);
    }
  });

  it('oculta secciones que no corresponden al rol', () => {
    renderLayout('/panel', 'evaluador');
    for (const label of ['Postulaciones', 'Vacantes', 'Cargos', 'Estadísticas', 'Auditoría', 'Microsoft 365']) {
      expect(screen.queryAllByText(label), `evaluador no debería ver ${label}`).toHaveLength(0);
    }
  });

  it('oculta estadísticas y M365 a jefatura', () => {
    renderLayout('/panel', 'jefatura');
    expect(screen.queryByText('Estadísticas')).not.toBeInTheDocument();
    expect(screen.queryByText('Microsoft 365')).not.toBeInTheDocument();
  });
});
