import { fireEvent, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { renderEn } from '../test/utils';
import { PerfilesPage } from './PerfilesPage';

const api = vi.hoisted(() => ({
  catalogos: vi.fn(),
  listar: vi.fn(),
  crear: vi.fn(),
  aprobar: vi.fn(),
}));
vi.mock('../api/s1', () => ({ apiS1: { catalogos: api.catalogos, perfiles: api } }));

const PERFIL = {
  id: 'p1', cargoId: 'c1', cargo: 'Operador', familia: 'Operativo', version: 1, estado: 'borrador',
  descripcion: 'Perfil base', competencias: ['Trabajo en equipo'], tests: [], preguntas: [],
  aprobadoPor: null, aprobadoEn: null, creadoEn: '2026-11-01T00:00:00Z',
};

beforeEach(() => {
  vi.clearAllMocks();
  api.catalogos.mockResolvedValue({ plantas: [], familias: [{ id: 'f1', nombre: 'Operativo' }], cargos: [] });
  api.listar.mockResolvedValue([PERFIL]);
  api.crear.mockResolvedValue(PERFIL);
  api.aprobar.mockResolvedValue({ ...PERFIL, estado: 'aprobado' });
});

describe('PerfilesPage', () => {
  it('crea un perfil con competencias y tests por línea', async () => {
    renderEn(<PerfilesPage />, { rol: 'admin' });
    expect(await screen.findByText('Operador · v1')).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/^Familia/), { target: { value: 'Operativo' } });
    fireEvent.change(screen.getByLabelText(/^Nombre del cargo/), { target: { value: 'Operador' } });
    fireEvent.change(screen.getByLabelText(/Descripción/), { target: { value: 'Perfil base' } });
    fireEvent.change(screen.getByLabelText(/Competencias/), { target: { value: 'Trabajo en equipo\nComunicación' } });
    fireEvent.change(screen.getByLabelText(/Tests/), { target: { value: 'Psicolaboral' } });
    fireEvent.change(screen.getByLabelText(/Preguntas/), { target: { value: '¿Disponibilidad?' } });
    fireEvent.click(screen.getByRole('button', { name: 'Crear cargo' }));

    await waitFor(() => expect(api.crear).toHaveBeenCalledWith({
      cargo: 'Operador',
      familia: 'Operativo',
      descripcion: 'Perfil base',
      competencias: ['Trabajo en equipo', 'Comunicación'],
      tests: ['Psicolaboral'],
      preguntas: ['¿Disponibilidad?'],
    }));
  });

  it('aprueba un perfil y muestra el error si falla', async () => {
    api.aprobar.mockRejectedValueOnce(new Error('No se pudo aprobar'));
    renderEn(<PerfilesPage />, { rol: 'admin' });
    fireEvent.click(await screen.findByRole('button', { name: 'Aprobar' }));
    await waitFor(() => expect(api.aprobar).toHaveBeenCalledWith('p1'));
    expect(await screen.findByText('No se pudo aprobar')).toBeInTheDocument();
  });

  it('deja el formulario en solo lectura para evaluador', async () => {
    renderEn(<PerfilesPage />, { rol: 'evaluador' });
    expect(await screen.findByText('Operador · v1')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Crear cargo' })).toBeDisabled();
    expect(screen.queryByRole('button', { name: 'Aprobar' })).not.toBeInTheDocument();
  });
});
