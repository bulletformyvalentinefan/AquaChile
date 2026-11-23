import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { SesionProvider } from '../context/SesionContext';
import { usuarioCon } from '../test/utils';
import { Layout } from './Layout';

function RutaActual() {
  const { pathname } = useLocation();
  return <p>{pathname}</p>;
}

function renderLayout(ruta: string) {
  return render(
    <MemoryRouter initialEntries={[ruta]}>
      <SesionProvider usuario={usuarioCon('admin')}>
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
    expect(screen.getByRole('button', { name: '+ Nueva Solicitud' })).toBeInTheDocument();
  });

  it('no repite el acceso a crear dentro del formulario', () => {
    renderLayout('/solicitudes/nueva');
    expect(screen.queryByRole('button', { name: '+ Nueva Solicitud' })).not.toBeInTheDocument();
  });

  it('no duplica el buscador en el topbar', () => {
    renderLayout('/solicitudes');
    expect(screen.queryByRole('search')).not.toBeInTheDocument();
  });

  it('abre Salmi desde el botón flotante', async () => {
    renderLayout('/solicitudes');
    const boton = screen.getByRole('button', { name: 'Abrir Salmi' });
    expect(boton).toHaveAttribute('title', 'Abrir Salmi');

    await userEvent.click(boton);

    expect(screen.getByText('/asistente')).toBeInTheDocument();
  });

  it('oculta el botón flotante dentro del asistente', () => {
    renderLayout('/asistente');
    expect(screen.queryByRole('button', { name: 'Abrir Salmi' })).not.toBeInTheDocument();
  });
});
