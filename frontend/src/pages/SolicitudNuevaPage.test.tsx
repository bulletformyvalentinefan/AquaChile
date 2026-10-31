import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ErrorApi } from '../api/cliente';
import { CANDIDATO, EVALUADORA, renderEn, solicitud } from '../test/utils';
import { SolicitudNuevaPage } from './SolicitudNuevaPage';

const api = vi.hoisted(() => ({ crear: vi.fn() }));
const candidatos = vi.hoisted(() => ({ listar: vi.fn() }));
const usuarios = vi.hoisted(() => ({ listar: vi.fn() }));
vi.mock('../api/solicitudes', () => ({ apiSolicitudes: api }));
vi.mock('../api/candidatos', () => ({ apiCandidatos: candidatos }));
vi.mock('../api/usuarios', () => ({ apiUsuarios: usuarios }));

beforeEach(() => {
  vi.clearAllMocks();
  api.crear.mockResolvedValue(solicitud({ id: 'nueva' }));
  candidatos.listar.mockResolvedValue([CANDIDATO]);
  usuarios.listar.mockResolvedValue([EVALUADORA]);
});

describe('SolicitudNuevaPage', () => {
  it('muestra el formulario y los candidatos', async () => {
    renderEn(<SolicitudNuevaPage />);

    expect(screen.getByRole('heading', { name: 'Nueva solicitud de evaluación' })).toBeInTheDocument();
    expect(await screen.findByRole('option', { name: /Pedro Ficticio/ })).toBeInTheDocument();
  });

  it('muestra los errores si se envía vacío', async () => {
    renderEn(<SolicitudNuevaPage />);
    await screen.findByRole('option', { name: /Pedro Ficticio/ });
    await userEvent.click(screen.getByRole('button', { name: 'Crear solicitud' }));

    expect(screen.getByText('Selecciona un candidato')).toBeInTheDocument();
    expect(api.crear).not.toHaveBeenCalled();
  });

  it('propone cargo y familia al elegir candidato y crea la solicitud', async () => {
    renderEn(<SolicitudNuevaPage />);
    const u = userEvent.setup();
    await u.selectOptions(await screen.findByLabelText(/Candidato/), CANDIDATO.id);

    expect(screen.getByLabelText(/Cargo/)).toHaveValue('Operador de planta');
    await u.selectOptions(screen.getByLabelText(/Profesional responsable/), EVALUADORA.id);
    await u.click(screen.getByRole('button', { name: 'Crear solicitud' }));

    await waitFor(() => expect(api.crear).toHaveBeenCalledWith(expect.objectContaining({ candidatoId: CANDIDATO.id, responsableId: EVALUADORA.id })));
  });

  it('muestra los errores de campo del backend', async () => {
    api.crear.mockRejectedValue(new ErrorApi(400, 'Datos inválidos', { candidatoId: 'El candidato no existe' }));
    renderEn(<SolicitudNuevaPage />);
    await userEvent.selectOptions(await screen.findByLabelText(/Candidato/), CANDIDATO.id);
    await userEvent.click(screen.getByRole('button', { name: 'Crear solicitud' }));

    expect(await screen.findByText('El candidato no existe')).toBeInTheDocument();
  });

  it('avisa si no hay candidatos y deshabilita el envío', async () => {
    candidatos.listar.mockResolvedValue([]);
    renderEn(<SolicitudNuevaPage />);

    expect(await screen.findByText(/No hay candidatos registrados/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Crear solicitud' })).toBeDisabled();
  });
});
