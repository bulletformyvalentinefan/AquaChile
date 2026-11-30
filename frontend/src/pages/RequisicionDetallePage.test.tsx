import { fireEvent, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { renderEn } from '../test/utils';
import { RequisicionDetallePage } from './RequisicionDetallePage';

const api = vi.hoisted(() => ({ obtener: vi.fn(), accion: vi.fn() }));
vi.mock('../api/s1', () => ({ apiS1: { requisiciones: api } }));

const REQ = {
  id: 'r1', codigo: 'REQ-2026-001', titulo: 'Operador de planta', plantaNombre: 'Calbuco',
  ubicacion: 'Calbuco', modalidad: 'presencial' as const, sueldoRango: '$850.000 - $1.000.000',
  headcount: 2, prioridad: 'alta' as const, fechaRequerida: '2026-12-01',
  fechaPublicacion: '2026-11-30T12:00:00Z', estado: 'aprobada' as const,
  solicitanteNombre: 'Julia Herrera', analistaNombre: 'Ana Morales',
  descripcion: 'Turnos rotativos.', funciones: 'Operar la línea.', requisitos: 'Enseñanza media.',
  beneficios: 'Seguro complementario.', familia: 'Operativo', cargo: 'Operador de planta',
  filtros: [{ id: 'f1', pregunta: '¿Tienes licencia?', respuestaEsperada: true, excluyente: true }],
  motivoRechazo: null,
};

describe('RequisicionDetallePage', () => {
  it('muestra los datos de la oferta y permite publicarla', async () => {
    api.obtener.mockResolvedValue(REQ);
    api.accion.mockResolvedValue({ ...REQ, estado: 'publicada' });
    renderEn(<RequisicionDetallePage />, { ruta: '/requisiciones/r1', patron: '/requisiciones/:id' });

    expect(await screen.findByRole('heading', { name: 'Operador de planta' })).toBeInTheDocument();
    expect(screen.getAllByText('Calbuco').length).toBeGreaterThan(0);
    expect(screen.getByText('Presencial')).toBeInTheDocument();
    expect(screen.getByText('$850.000 - $1.000.000')).toBeInTheDocument();
    expect(screen.getByText('Operar la línea.')).toBeInTheDocument();
    expect(screen.getByText('¿Tienes licencia?', { exact: false })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Publicar' }));
    await waitFor(() => expect(api.accion).toHaveBeenCalledWith('r1', 'publicar', ''));
  });

  it('explica cuando el rol no puede cambiar el estado', async () => {
    api.obtener.mockResolvedValue(REQ);
    renderEn(<RequisicionDetallePage />, { ruta: '/requisiciones/r1', patron: '/requisiciones/:id', rol: 'evaluador' });
    expect(await screen.findByText(/Solo lectura/)).toBeInTheDocument();
  });

  it('muestra el error de carga', async () => {
    api.obtener.mockRejectedValue(new Error('No se pudo conectar'));
    renderEn(<RequisicionDetallePage />, { ruta: '/requisiciones/r1', patron: '/requisiciones/:id' });
    expect(await screen.findByRole('alert')).toHaveTextContent('No se pudo conectar');
  });
});
