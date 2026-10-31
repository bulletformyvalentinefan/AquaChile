import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { evaluacion, renderEn, solicitud } from '../test/utils';
import { EvaluacionSeccion } from './EvaluacionSeccion';

const api = vi.hoisted(() => ({ listarPorSolicitud: vi.fn(), crear: vi.fn(), actualizar: vi.fn() }));
vi.mock('../api/evaluaciones', () => ({ apiEvaluaciones: api }));

beforeEach(() => {
  vi.clearAllMocks();
  api.listarPorSolicitud.mockResolvedValue([]);
  api.crear.mockResolvedValue(evaluacion());
  api.actualizar.mockResolvedValue(evaluacion({ estado: 'Completada' }));
});

describe('EvaluacionSeccion', () => {
  it('no ofrece registrar en una solicitud pendiente', async () => {
    renderEn(<EvaluacionSeccion solicitud={solicitud()} />, { rol: 'evaluador' });
    expect(await screen.findByText(/estará disponible cuando/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Registrar evaluación' })).not.toBeInTheDocument();
  });

  it('registra una evaluación', async () => {
    renderEn(<EvaluacionSeccion solicitud={solicitud({ estado: 'En proceso' })} />, { rol: 'evaluador' });
    await userEvent.selectOptions(await screen.findByLabelText(/resultado/i), 'Recomendado');
    await userEvent.click(screen.getByRole('button', { name: 'Registrar evaluación' }));
    await waitFor(() => expect(api.crear).toHaveBeenCalledWith(expect.objectContaining({ solicitudId: 's1', resultado: 'Recomendado' })));
  });

  it('muestra una evaluación en modo lectura', async () => {
    api.listarPorSolicitud.mockResolvedValue([evaluacion({ resultado: 'No recomendado', observaciones: 'Faltó experiencia.' })]);
    renderEn(<EvaluacionSeccion solicitud={solicitud({ estado: 'En proceso' })} />, { rol: 'jefatura' });
    expect(await screen.findByText('No recomendado')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Guardar evaluación' })).not.toBeInTheDocument();
  });

  it('valida el resultado antes de enviar', async () => {
    renderEn(<EvaluacionSeccion solicitud={solicitud({ estado: 'En proceso' })} />, { rol: 'evaluador' });
    await userEvent.click(await screen.findByRole('button', { name: 'Registrar evaluación' }));
    expect(screen.getByText('Selecciona un resultado')).toBeInTheDocument();
  });

  it('actualiza una evaluación existente', async () => {
    api.listarPorSolicitud.mockResolvedValue([evaluacion()]);
    renderEn(<EvaluacionSeccion solicitud={solicitud({ estado: 'En proceso' })} />, { rol: 'evaluador' });
    await userEvent.selectOptions(await screen.findByLabelText(/estado/i), 'Completada');
    await userEvent.click(screen.getByRole('button', { name: 'Guardar evaluación' }));
    await waitFor(() => expect(api.actualizar).toHaveBeenCalledWith('e1', expect.objectContaining({ estado: 'Completada' })));
  });
});
