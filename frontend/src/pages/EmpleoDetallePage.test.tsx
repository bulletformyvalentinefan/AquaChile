import { screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { renderEn } from '../test/utils';
import { EmpleoDetallePage } from './EmpleoDetallePage';

const api = vi.hoisted(() => ({ obtener: vi.fn() }));
vi.mock('../api/s1', () => ({ apiEmpleos: api }));

const OFERTA = {
  id: 'r1',
  codigo: 'REQ-1',
  titulo: 'Operador de planta - Calbuco',
  plantaNombre: 'Calbuco',
  cargo: 'Operador de planta',
  familia: 'Operativo',
  headcount: 2,
  prioridad: 'alta',
  descripcion: 'Cobertura de turnos.',
  ubicacion: 'Calbuco',
  modalidad: 'presencial',
  funciones: 'Operar la línea.',
  requisitos: 'Enseñanza media.',
  beneficios: 'Seguro complementario.',
  sueldoRango: '$850.000 - $1.000.000',
  fechaPublicacion: '2026-11-30T12:00:00Z',
  estado: 'publicada',
};

describe('EmpleoDetallePage', () => {
  it('muestra todos los antecedentes y el botón para postular', async () => {
    api.obtener.mockResolvedValue(OFERTA);
    renderEn(<EmpleoDetallePage />, { ruta: '/empleos/r1', patron: '/empleos/:id' });

    expect(await screen.findByRole('heading', { name: OFERTA.titulo })).toBeInTheDocument();
    expect(screen.getByText(/Calbuco · Presencial · \$850.000/)).toBeInTheDocument();
    expect(screen.getByText('Operar la línea.')).toBeInTheDocument();
    expect(screen.getByText('Enseñanza media.')).toBeInTheDocument();
    expect(screen.getByText('Seguro complementario.')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Postular a esta vacante' })).toHaveAttribute('href', '/postular/r1');
  });

  it('avisa cuando la vacante no está disponible', async () => {
    api.obtener.mockRejectedValue(new Error('404'));
    renderEn(<EmpleoDetallePage />, { ruta: '/empleos/r1', patron: '/empleos/:id' });
    expect(await screen.findByRole('alert')).toHaveTextContent('La vacante no está disponible.');
  });
});
