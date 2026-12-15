import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ErrorApi } from '../api/cliente';
import { SesionProvider } from '../context/SesionContext';
import type { Usuario } from '../lib/types';
import { LoginPage } from './LoginPage';

const api = vi.hoisted(() => ({ login: vi.fn() }));
vi.mock('../api/auth', () => ({ apiAuth: api }));
const ADMIN: Usuario = { id: '1', nombre: 'Administrador', correo: 'admin@demo.cl', rol: 'admin' };

function renderLogin(usuario?: Usuario) {
  return render(
    <MemoryRouter initialEntries={['/login']}>
      <SesionProvider usuario={usuario}>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/panel" element={<p>Panel</p>} />
        </Routes>
      </SesionProvider>
    </MemoryRouter>,
  );
}

beforeEach(() => vi.clearAllMocks());

describe('LoginPage', () => {
  it('inicia sesión', async () => {
    api.login.mockResolvedValue(ADMIN);
    renderLogin();
    await userEvent.type(screen.getByLabelText(/Clave/), 'demo1234');
    await userEvent.click(screen.getByRole('button', { name: 'Ingresar' }));
    expect(await screen.findByText('Panel')).toBeInTheDocument();
    expect(api.login).toHaveBeenCalledWith('admin@demo.cl', 'demo1234');
  });

  it('muestra el error de acceso', async () => {
    api.login.mockRejectedValue(new ErrorApi(401, 'No existe un usuario con ese correo'));
    renderLogin();
    await userEvent.type(screen.getByLabelText(/Clave/), 'mala');
    await userEvent.click(screen.getByRole('button', { name: 'Ingresar' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('No existe un usuario');
  });

  it('redirige si ya hay sesión', () => {
    renderLogin(ADMIN);
    expect(screen.getByText('Panel')).toBeInTheDocument();
  });
});
