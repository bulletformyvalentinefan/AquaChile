import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, describe, expect, it } from 'vitest';
import { CLAVE_SESION, guardarSesion } from '../lib/sesion';
import type { Usuario } from '../lib/types';
import { SesionProvider, useSesion } from './SesionContext';

const ADMIN: Usuario = { id: '00000000-0000-4000-8000-000000000001', nombre: 'Admin Demo', correo: 'admin@demo.cl', rol: 'admin' };

function Perfil() {
  const { usuario } = useSesion();
  return <p>{usuario?.nombre ?? 'sin sesión'}</p>;
}

function renderProvider(ruta = '/') {
  return render(
    <MemoryRouter initialEntries={[ruta]}>
      <SesionProvider>
        <Routes>
          <Route path="/" element={<Perfil />} />
          <Route path="/login" element={<p>Pantalla de login</p>} />
        </Routes>
      </SesionProvider>
    </MemoryRouter>,
  );
}

afterEach(() => localStorage.clear());

describe('SesionProvider', () => {
  it('recupera la sesión guardada en localStorage', () => {
    guardarSesion(ADMIN);
    renderProvider();
    expect(screen.getByText('Admin Demo')).toBeInTheDocument();
  });

  it('ignora una sesión corrupta y pide login', async () => {
    localStorage.setItem(CLAVE_SESION, '{no-es-json');
    renderProvider();
    expect(await screen.findByText('Pantalla de login')).toBeInTheDocument();
  });

  it('redirige a /login si no hay sesión', async () => {
    renderProvider('/');
    expect(await screen.findByText('Pantalla de login')).toBeInTheDocument();
  });
});
