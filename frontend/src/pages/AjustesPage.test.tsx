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

beforeEach(() => {
  vi.clearAllMocks();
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
});
