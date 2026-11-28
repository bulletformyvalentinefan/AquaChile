import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { renderEn } from '../test/utils';
import { AjustesPage } from './AjustesPage';

const api = vi.hoisted(() => ({
  preferencias: vi.fn(),
  guardarPreferencias: vi.fn(),
}));
vi.mock('../api/avisos', () => ({ apiAvisos: api }));
const google = vi.hoisted(() => ({
  GOOGLE_CLIENT_ID: 'client.apps.googleusercontent.com',
  cargarGoogleCalendar: vi.fn(),
  conectarGoogleCalendar: vi.fn(),
  leerConexionGoogle: vi.fn(),
  borrarConexionGoogle: vi.fn(),
}));
vi.mock('../api/googleCalendar', () => google);

beforeEach(() => {
  vi.clearAllMocks();
  google.cargarGoogleCalendar.mockResolvedValue(undefined);
  google.leerConexionGoogle.mockReturnValue(null);
  google.conectarGoogleCalendar.mockResolvedValue({
    email: 'ana@demo.cl',
    resumen: 'Calendario de Ana',
    conectadoEn: '2026-11-27T00:00:00Z',
  });
  google.borrarConexionGoogle.mockReturnValue(undefined);
  api.preferencias.mockResolvedValue({
    campanita: true,
    correo: true,
    correoDestino: null,
    correoUsuario: 'ana@demo.cl',
  });
  api.guardarPreferencias.mockResolvedValue({
    campanita: true,
    correo: true,
    correoDestino: 'avisos@demo.cl',
  });
});

describe('AjustesPage', () => {
  it('guarda el correo de avisos', async () => {
    renderEn(<AjustesPage />);
    const campo = await screen.findByLabelText(/Correo para avisos/i);
    await userEvent.type(campo, 'avisos@demo.cl');
    await userEvent.click(screen.getByRole('button', { name: 'Guardar preferencias' }));

    await waitFor(() =>
      expect(api.guardarPreferencias).toHaveBeenCalledWith({
        campanita: true,
        correo: true,
        correoDestino: 'avisos@demo.cl',
      }),
    );
    expect(await screen.findByText('Preferencias guardadas.')).toBeInTheDocument();
  });

  it('conecta la cuenta de Google Calendar', async () => {
    renderEn(<AjustesPage />);
    await userEvent.click(await screen.findByRole('button', { name: 'Conectar Google Calendar' }));

    expect(await screen.findByText(/Conectado como/)).toHaveTextContent('ana@demo.cl');
    expect(google.conectarGoogleCalendar).toHaveBeenCalledWith('u-admin');
  });
});
