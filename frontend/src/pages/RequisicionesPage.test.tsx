import { fireEvent, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { renderEn } from '../test/utils';
import { RequisicionesPage } from './RequisicionesPage';

const api = vi.hoisted(() => ({ requisiciones: { listar: vi.fn() } }));
vi.mock('../api/s1', () => ({ apiS1: api }));

beforeEach(() => {
  vi.clearAllMocks();
  api.requisiciones.listar.mockResolvedValue([]);
});

describe('RequisicionesPage', () => {
  it('no muestra el vacío cuando la carga falla', async () => {
    api.requisiciones.listar.mockRejectedValueOnce(new Error('No se pudo conectar'));
    renderEn(<RequisicionesPage />, { ruta: '/requisiciones' });
    expect(await screen.findByRole('alert')).toHaveTextContent('No se pudo conectar');
    expect(screen.queryByText('Aún no hay requisiciones.')).not.toBeInTheDocument();
  });

  it('muestra los estados con mayúscula inicial', async () => {
    api.requisiciones.listar.mockResolvedValue([{
      id: 'r1',
      codigo: 'REQ-1',
      titulo: 'Operador de planta',
      cargo: 'Operador de planta',
      plantaNombre: null,
      estado: 'aprobada',
    }]);
    renderEn(<RequisicionesPage />, { ruta: '/requisiciones' });
    expect(await screen.findByText('Aprobada')).toBeInTheDocument();
  });
});

describe('RequisicionesPage: vista móvil', () => {
  it('muestra tarjetas en móvil y filtra por estado', async () => {
    vi.stubGlobal('matchMedia', () => ({ matches: true, addEventListener: () => {}, removeEventListener: () => {} }));
    api.requisiciones.listar.mockResolvedValue([{
      id: 'r1', codigo: 'REQ-1', titulo: 'Operador de planta', cargo: 'Operador de planta',
      plantaNombre: 'Calbuco', estado: 'publicada',
    }]);
    renderEn(<RequisicionesPage />, { ruta: '/requisiciones' });
    expect(await screen.findByText('REQ-1')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Ver detalle' })).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Filtrar requisiciones'), { target: { value: 'publicada' } });
    expect(api.requisiciones.listar).toHaveBeenLastCalledWith({ estado: 'publicada' });
    vi.unstubAllGlobals();
  });
});
