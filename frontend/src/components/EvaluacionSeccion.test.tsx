import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ErrorApi } from '../api/cliente';
import { evaluacion, renderEn, solicitud } from '../test/utils';
import { EvaluacionSeccion } from './EvaluacionSeccion';

const api = vi.hoisted(() => ({ listarPorSolicitud: vi.fn(), crear: vi.fn(), actualizar: vi.fn() }));
vi.mock('../api/evaluaciones', () => ({ apiEvaluaciones: api }));

beforeEach(() => {
  vi.clearAllMocks();
  api.listarPorSolicitud.mockResolvedValue([]);
  api.crear.mockResolvedValue(evaluacion());
});

describe('EvaluacionSeccion', () => {
  it('no ofrece registrar mientras la solicitud está pendiente', async () => {
    renderEn(<EvaluacionSeccion solicitud={solicitud()} />, { rol: 'evaluador' });
    expect(await screen.findByText('La evaluación estará disponible cuando la solicitud esté En proceso.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Registrar evaluación' })).not.toBeInTheDocument();
  });

  it('no ofrece registrar en una solicitud finalizada sin evaluación', async () => {
    renderEn(<EvaluacionSeccion solicitud={solicitud({ estado: 'Finalizada' })} />, { rol: 'evaluador' });
    expect(await screen.findByText('Aún no hay evaluación registrada.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Registrar evaluación' })).not.toBeInTheDocument();
  });

  it('registra una evaluación con el resultado elegido', async () => {
    renderEn(<EvaluacionSeccion solicitud={solicitud({ estado: 'En proceso' })} />, { rol: 'evaluador' });
    await userEvent.selectOptions(await screen.findByLabelText(/resultado/i), 'Recomendado');
    await userEvent.click(screen.getByRole('button', { name: 'Registrar evaluación' }));
    await waitFor(() => expect(api.crear).toHaveBeenCalledWith(expect.objectContaining({ solicitudId: 's1', resultado: 'Recomendado' })));
  });

  it('muestra la evaluación registrada en modo lectura', async () => {
    api.listarPorSolicitud.mockResolvedValue([evaluacion({ resultado: 'No recomendado', observaciones: 'Faltó experiencia.' })]);
    renderEn(<EvaluacionSeccion solicitud={solicitud({ estado: 'En proceso' })} />, { rol: 'jefatura' });
    expect(await screen.findByText('No recomendado')).toBeInTheDocument();
    expect(screen.getByText('Faltó experiencia.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Guardar evaluación' })).not.toBeInTheDocument();
  });

  it('muestra un error de validación si falta el resultado', async () => {
    renderEn(<EvaluacionSeccion solicitud={solicitud({ estado: 'En proceso' })} />, { rol: 'evaluador' });
    await userEvent.click(await screen.findByRole('button', { name: 'Registrar evaluación' }));
    expect(screen.getByText('Selecciona un resultado')).toBeInTheDocument();
  });

  it('actualiza una evaluación existente', async () => {
    api.listarPorSolicitud.mockResolvedValue([evaluacion()]);
    api.actualizar.mockResolvedValue(evaluacion({ estado: 'Completada' }));
    renderEn(<EvaluacionSeccion solicitud={solicitud({ estado: 'En proceso' })} />, { rol: 'evaluador' });

    await userEvent.selectOptions(await screen.findByLabelText(/estado/i), 'Completada');
    await userEvent.click(screen.getByRole('button', { name: 'Guardar evaluación' }));
    await waitFor(() => expect(api.actualizar).toHaveBeenCalledWith('e1', expect.objectContaining({ estado: 'Completada' })));
  });

  it('muestra el error del backend al guardar', async () => {
    api.crear.mockRejectedValue(new ErrorApi(409, 'La solicitud ya tiene una evaluación registrada'));
    renderEn(<EvaluacionSeccion solicitud={solicitud({ estado: 'En proceso' })} />, { rol: 'evaluador' });
    await userEvent.selectOptions(await screen.findByLabelText(/resultado/i), 'Recomendado');
    await userEvent.click(screen.getByRole('button', { name: 'Registrar evaluación' }));
    expect(await screen.findByText('La solicitud ya tiene una evaluación registrada')).toBeInTheDocument();
  });
});
