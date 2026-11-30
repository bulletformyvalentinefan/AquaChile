import { fireEvent, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { renderEn } from '../test/utils';
import { AvisosBell } from './AvisosBell';

const api = vi.hoisted(() => ({
  resumen: vi.fn(),
  listar: vi.fn(),
  marcarLeida: vi.fn(),
  leerTodas: vi.fn(),
}));
vi.mock('../api/avisos', () => ({ apiAvisos: api }));

const AVISOS = [
  { id: 'a1', tipo: 'postulacion_nueva', titulo: 'Nueva postulación', cuerpo: 'Camila postuló', enlace: '/postulaciones', leida: false, creadoEn: '2026-11-30T10:00:00Z' },
  { id: 'a2', tipo: 'entrevista', titulo: 'Entrevista mañana', cuerpo: '', enlace: null, leida: true, creadoEn: '2026-11-30T09:00:00Z' },
];

beforeEach(() => {
  vi.clearAllMocks();
  api.resumen.mockResolvedValue({ noLeidos: 2, total: 3 });
  api.listar.mockResolvedValue(AVISOS);
  api.marcarLeida.mockResolvedValue(undefined);
  api.leerTodas.mockResolvedValue({ actualizadas: 2 });
});

function abrir() {
  const summary = screen.getByLabelText(/^Avisos/);
  const details = summary.closest('details')!;
  details.open = true;
  fireEvent(details, new Event('toggle'));
  return details;
}

describe('AvisosBell', () => {
  it('muestra los avisos sin leer en el badge', async () => {
    renderEn(<AvisosBell />);
    expect(await screen.findByLabelText('Avisos, 2 sin leer')).toBeInTheDocument();
    expect(screen.getByText('2')).toBeInTheDocument();
    await waitFor(() => expect(api.resumen).toHaveBeenCalled());
  });

  it('lista los avisos, marca uno como leído y navega a su enlace', async () => {
    renderEn(<AvisosBell />);
    abrir();
    expect(await screen.findByText('Nueva postulación')).toBeInTheDocument();
    expect(screen.getByText('Entrevista mañana')).toBeInTheDocument();

    fireEvent.click(screen.getByText('Nueva postulación'));
    await waitFor(() => expect(api.marcarLeida).toHaveBeenCalledWith('a1'));
    expect(screen.queryByLabelText('Avisos, 2 sin leer')).not.toBeInTheDocument();
  });

  it('marca todas como leídas y abre la configuración', async () => {
    renderEn(<AvisosBell />);
    abrir();
    await screen.findByText('Nueva postulación');
    fireEvent.click(screen.getByRole('button', { name: 'Marcar todas' }));
    await waitFor(() => expect(api.leerTodas).toHaveBeenCalled());
    fireEvent.click(screen.getByRole('button', { name: 'Configurar avisos' }));
    expect(screen.getByRole('button', { name: 'Configurar avisos' })).toBeInTheDocument();
  });
});
