import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ErrorApi } from '../api/cliente';
import { SesionProvider } from '../context/SesionContext';
import { CLAVE_SESION } from '../lib/sesion';
import type { Usuario } from '../lib/types';
import { LoginPage } from './LoginPage';

const api = vi.hoisted(() => ({ login: vi.fn() }));
vi.mock('../api/auth', () => ({ apiAuth: api }));

const ADMIN: Usuario = { id: '00000000-0000-4000-8000-000000000001', nombre: 'Admin Demo', correo: 'admin@demo.cl', rol: 'admin' };

function renderLogin(usuario?: Usuario) {
  return render(
    <MemoryRouter initialEntries={['/login']}>
      <SesionProvider usuario={usuario}>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/" element={<p>Inicio</p>} />
        </Routes>
      </SesionProvider>
    </MemoryRouter>,
  );
}

beforeEach(() => vi.clearAllMocks());

describe('LoginPage', () => {
  it('muestra los usuarios ficticios de demo', () => {
    renderLogin();
    expect(screen.getByRole('option', { name: /Admin Demo/ })).toBeInTheDocument();
    expect(screen.getByRole('option', { name: /Ana Analista/ })).toBeInTheDocument();
    expect(screen.getByRole('option', { name: /Elena Evaluadora/ })).toBeInTheDocument();
    expect(screen.getByRole('option', { name: /Julia Jefatura/ })).toBeInTheDocument();
  });

  it('inicia sesión y guarda el usuario', async () => {
    api.login.mockResolvedValue(ADMIN);
    renderLogin();

    await userEvent.click(screen.getByRole('button', { name: 'Ingresar' }));
    expect(await screen.findByText('Inicio')).toBeInTheDocument();
    expect(api.login).toHaveBeenCalledWith('admin@demo.cl');
    expect(JSON.parse(localStorage.getItem(CLAVE_SESION) ?? 'null')).toEqual(ADMIN);
  });

  it('muestra el error si el correo no existe', async () => {
    api.login.mockRejectedValue(new ErrorApi(401, 'No existe un usuario con ese correo'));
    renderLogin();

    await userEvent.click(screen.getByRole('button', { name: 'Ingresar' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('No existe un usuario con ese correo');
  });

  it('si ya hay sesión redirige al inicio', () => {
    renderLogin(ADMIN);
    expect(screen.getByText('Inicio')).toBeInTheDocument();
  });
});
