import { fireEvent, screen, waitFor } from '@testing-library/react';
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

  it('exige un resultado y luego registra la evaluación', async () => {
    renderEn(<EvaluacionSeccion solicitud={solicitud({ estado: 'En proceso' })} />, { rol: 'evaluador' });
    await userEvent.click(await screen.findByRole('button', { name: 'Registrar evaluación' }));
    expect(screen.getByText('Selecciona un resultado')).toBeInTheDocument();
    expect(api.crear).not.toHaveBeenCalled();
    await userEvent.selectOptions(await screen.findByLabelText(/resultado/i), 'Recomendado');
    await userEvent.click(screen.getByRole('button', { name: 'Registrar evaluación' }));
    await waitFor(() => expect(api.crear).toHaveBeenCalledWith(expect.objectContaining({ solicitudId: 's1', resultado: 'Recomendado' })));
  });

  it('explica que el evaluador aún no registra la evaluación', async () => {
    const s = solicitud({ estado: 'En proceso', responsableId: 'u-1', responsableNombre: 'Camila Fuentes' });
    renderEn(<EvaluacionSeccion solicitud={s} />, { rol: 'analista' });
    expect(await screen.findByText(/Camila Fuentes.*aún no registra/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Registrar evaluación' })).not.toBeInTheDocument();
  });

  it('pide asignar un responsable si la solicitud no tiene', async () => {
    renderEn(<EvaluacionSeccion solicitud={solicitud({ estado: 'En proceso' })} />, { rol: 'analista' });
    expect(await screen.findByText(/Asigna un responsable en Gestión/)).toBeInTheDocument();
  });

  it('muestra una evaluación en modo lectura', async () => {
    api.listarPorSolicitud.mockResolvedValue([evaluacion({ resultado: 'No recomendado', observaciones: 'Faltó experiencia.' })]);
    renderEn(<EvaluacionSeccion solicitud={solicitud({ estado: 'En proceso' })} />, { rol: 'jefatura' });
    expect(await screen.findByText('No recomendado')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Guardar evaluación' })).not.toBeInTheDocument();
  });

  it('deja la evaluación en solo lectura cuando el proceso está cerrado', async () => {
    api.listarPorSolicitud.mockResolvedValue([evaluacion({ estado: 'Completada' })]);
    renderEn(<EvaluacionSeccion solicitud={solicitud({ estado: 'Finalizada' })} />, { rol: 'evaluador' });
    expect(await screen.findByText(/proceso está cerrado/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Guardar evaluación' })).not.toBeInTheDocument();
  });

  it('actualiza una evaluación existente y avisa que quedó guardada', async () => {
    api.listarPorSolicitud.mockResolvedValue([evaluacion()]);
    renderEn(<EvaluacionSeccion solicitud={solicitud({ estado: 'En proceso' })} />, { rol: 'evaluador' });
    await userEvent.selectOptions(await screen.findByLabelText(/estado/i), 'Completada');
    await userEvent.click(screen.getByRole('button', { name: 'Guardar evaluación' }));
    await waitFor(() => expect(api.actualizar).toHaveBeenCalledWith('e1', expect.objectContaining({ estado: 'Completada' })));
    expect(await screen.findByText('Evaluación guardada.')).toBeInTheDocument();
  });

  it('no envía dos veces el mismo guardado', async () => {
    api.listarPorSolicitud.mockResolvedValue([evaluacion()]);
    let resolver!: (valor: ReturnType<typeof evaluacion>) => void;
    api.actualizar.mockImplementationOnce(() => new Promise((resolve) => { resolver = resolve; }));
    const { container } = renderEn(<EvaluacionSeccion solicitud={solicitud({ estado: 'En proceso' })} />, { rol: 'evaluador' });
    await screen.findByRole('button', { name: 'Guardar evaluación' });

    const form = container.querySelector('form')!;
    fireEvent.submit(form);
    fireEvent.submit(form);
    expect(api.actualizar).toHaveBeenCalledTimes(1);
    resolver(evaluacion({ estado: 'Completada' }));
    await waitFor(() => expect(api.actualizar).toHaveBeenCalledTimes(1));
  });
});

describe('EvaluacionSeccion: validaciones de cierre', () => {
  it('exige la nota de todas las competencias al completar', async () => {
    const { apiS1 } = await import('../api/s1');
    vi.spyOn(apiS1.perfiles, 'listar').mockResolvedValue([{
      id: 'p1', cargoId: 'c1', cargo: 'Operador de planta', familia: 'Operativo', version: 1,
      estado: 'aprobado', descripcion: '', competencias: ['Liderazgo'], tests: [], preguntas: [],
      aprobadoPor: null, aprobadoEn: null, creadoEn: '',
    }]);
    api.listarPorSolicitud.mockResolvedValue([]);
    renderEn(<EvaluacionSeccion solicitud={solicitud({ estado: 'En proceso' })} />, { rol: 'evaluador' });

    await userEvent.click(await screen.findByRole('button', { name: 'Registrar evaluación' }));
    await userEvent.selectOptions(await screen.findByLabelText(/resultado/i), 'Recomendado');
    await userEvent.selectOptions(await screen.findByLabelText(/estado/i), 'Completada');
    await userEvent.click(screen.getByRole('button', { name: 'Registrar evaluación' }));
    expect(await screen.findByText('Completa la nota de todas las competencias antes de cerrar la evaluación.')).toBeInTheDocument();
    expect(api.crear).not.toHaveBeenCalled();
  });
});

describe('EvaluacionSeccion: error del servidor', () => {
  it('muestra el error y los campos que rechaza la API', async () => {
    const { ErrorApi } = await import('../api/cliente');
    api.listarPorSolicitud.mockResolvedValue([]);
    api.crear.mockRejectedValueOnce(new ErrorApi(400, 'Datos inválidos', { resultado: 'Revisa el resultado' }));
    renderEn(<EvaluacionSeccion solicitud={solicitud({ estado: 'En proceso' })} />, { rol: 'evaluador' });

    await userEvent.click(await screen.findByRole('button', { name: 'Registrar evaluación' }));
    await userEvent.selectOptions(await screen.findByLabelText(/resultado/i), 'Recomendado');
    await userEvent.click(screen.getByRole('button', { name: 'Registrar evaluación' }));
    expect(await screen.findByText('Datos inválidos')).toBeInTheDocument();
    expect(screen.getByText('Revisa el resultado')).toBeInTheDocument();
  });
});
