import { fireEvent, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { renderEn } from '../test/utils';
import { RequisicionFormPage } from './RequisicionFormPage';

const api = vi.hoisted(() => ({
  catalogos: vi.fn(),
  crear: vi.fn(),
}));
vi.mock('../api/s1', () => ({ apiS1: { catalogos: api.catalogos, requisiciones: { crear: api.crear } } }));

const CATALOGOS = {
  plantas: [{ id: 'p1', nombre: 'Calbuco' }],
  familias: [{ id: 'f1', nombre: 'Operativo' }],
  cargos: [],
};

describe('RequisicionFormPage', () => {
  it('crea la oferta con ubicación, modalidad, funciones y sueldo', async () => {
    api.catalogos.mockResolvedValue(CATALOGOS);
    api.crear.mockResolvedValue({ id: 'r1' });
    renderEn(<RequisicionFormPage />, { ruta: '/requisiciones/nueva', patron: '/requisiciones/nueva' });

    fireEvent.change(screen.getByLabelText(/Título/), { target: { value: 'Operador de planta' } });
    fireEvent.change(await screen.findByLabelText(/Familia/), { target: { value: 'Operativo' } });
    fireEvent.change(screen.getByLabelText(/^Cargo/), { target: { value: 'Operador de planta' } });
    fireEvent.change(screen.getByLabelText(/^Cupos/), { target: { value: '3' } });
    fireEvent.change(screen.getByLabelText(/Ubicación/), { target: { value: 'Calbuco' } });
    fireEvent.change(screen.getByLabelText(/Modalidad/), { target: { value: 'hibrida' } });
    fireEvent.change(screen.getByLabelText(/Sueldo o rango/), { target: { value: '$900.000' } });
    fireEvent.change(screen.getByLabelText(/Funciones principales/), { target: { value: 'Operar la línea.' } });
    fireEvent.change(screen.getByLabelText(/^Requisitos/), { target: { value: 'Enseñanza media.' } });
    fireEvent.change(screen.getByLabelText(/^Beneficios/), { target: { value: 'Seguro complementario.' } });

    fireEvent.click(screen.getByRole('button', { name: '+ Agregar pregunta' }));
    fireEvent.change(screen.getByPlaceholderText('¿Tienes licencia de conducir vigente?'), { target: { value: '¿Tienes licencia?' } });
    fireEvent.change(screen.getByLabelText('Respuesta esperada'), { target: { value: 'no' } });
    fireEvent.click(screen.getByRole('button', { name: 'Crear requisición' }));

    await waitFor(() => expect(api.crear).toHaveBeenCalledTimes(1));
    expect(api.crear).toHaveBeenCalledWith(expect.objectContaining({
      titulo: 'Operador de planta',
      familia: 'Operativo',
      headcount: 3,
      ubicacion: 'Calbuco',
      modalidad: 'hibrida',
      sueldoRango: '$900.000',
      funciones: 'Operar la línea.',
      requisitos: 'Enseñanza media.',
      beneficios: 'Seguro complementario.',
      filtros: [expect.objectContaining({ pregunta: '¿Tienes licencia?', respuestaEsperada: false })],
    }));
  });

  it('muestra el error del backend al guardar', async () => {
    api.catalogos.mockResolvedValue(CATALOGOS);
    api.crear.mockRejectedValue(new Error('Falta el título'));
    renderEn(<RequisicionFormPage />, { ruta: '/requisiciones/nueva', patron: '/requisiciones/nueva' });

    fireEvent.change(screen.getByLabelText(/Título/), { target: { value: 'X' } });
    fireEvent.click(screen.getByRole('button', { name: 'Crear requisición' }));
    expect(await screen.findByText('Falta el título')).toBeInTheDocument();
  });
});
