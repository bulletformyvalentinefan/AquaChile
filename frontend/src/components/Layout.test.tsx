import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { SesionProvider } from '../context/SesionContext';
import { usuarioCon } from '../test/utils';
import { Layout } from './Layout';

function renderLayout(ruta: string) {
  return render(
    <MemoryRouter initialEntries={[ruta]}>
      <SesionProvider usuario={usuarioCon('admin')}>
        <Layout>
          <p>contenido</p>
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
});
