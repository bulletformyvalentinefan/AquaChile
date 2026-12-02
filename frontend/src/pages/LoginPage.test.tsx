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

function renderLogin(usuario?: Usuario, desde?: string) {
  return render(
    <MemoryRouter initialEntries={[{ pathname: '/login', state: desde ? { desde } : null }]}>
      <SesionProvider usuario={usuario}>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/panel" element={<p>Panel</p>} />
          <Route path="/solicitudes/:id" element={<p>Detalle abierto</p>} />
        </Routes>
      </SesionProvider>
    </MemoryRouter>,
  );
}

beforeEach(() => vi.clearAllMocks());

describe('LoginPage', () => {
  it('inicia sesión', async () => {
    api.login.mockResolvedValue({ usuario: ADMIN, token: 'token-test' });
    renderLogin();
    await userEvent.type(screen.getByLabelText(/Correo/), 'admin@demo.cl');
    await userEvent.type(screen.getByLabelText(/Contraseña/), 'demo1234');
    await userEvent.click(screen.getByRole('button', { name: 'Ingresar' }));
    expect(await screen.findByText('Panel')).toBeInTheDocument();
    expect(api.login).toHaveBeenCalledWith('admin@demo.cl', 'demo1234');
  });

  it('vuelve a la ruta protegida después de iniciar sesión', async () => {
    api.login.mockResolvedValue({ usuario: ADMIN, token: 'token-test' });
    renderLogin(undefined, '/solicitudes/s1?estado=En%20proceso');
    await userEvent.type(screen.getByLabelText(/Correo/), 'admin@demo.cl');
    await userEvent.type(screen.getByLabelText(/Contraseña/), 'demo1234');
    await userEvent.click(screen.getByRole('button', { name: 'Ingresar' }));
    expect(await screen.findByText('Detalle abierto')).toBeInTheDocument();
  });

  it('muestra el error de acceso', async () => {
    api.login.mockRejectedValue(new ErrorApi(401, 'Correo o contraseña incorrectos'));
    renderLogin();
    await userEvent.type(screen.getByLabelText(/Correo/), 'admin@demo.cl');
    await userEvent.type(screen.getByLabelText(/Contraseña/), 'incorrecta');
    await userEvent.click(screen.getByRole('button', { name: 'Ingresar' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Correo o contraseña incorrectos');
  });

  it('redirige si ya hay sesión', () => {
    renderLogin(ADMIN);
    expect(screen.getByText('Panel')).toBeInTheDocument();
  });
});
