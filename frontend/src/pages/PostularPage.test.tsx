import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ErrorApi } from '../api/cliente';
import { renderEn } from '../test/utils';
import { PostularPage } from './PostularPage';

const api = vi.hoisted(() => ({ crear: vi.fn() }));
const empleos = vi.hoisted(() => ({ obtener: vi.fn() }));
vi.mock('../api/postulaciones', () => ({ apiPostulaciones: api }));
vi.mock('../api/s1', () => ({ apiEmpleos: empleos }));

beforeEach(() => {
  vi.clearAllMocks();
  api.crear.mockResolvedValue({ codigo: 'ABC12345' });
  empleos.obtener.mockResolvedValue({
    id: 'r1',
    titulo: 'Técnico de mantención',
    cargo: 'Técnico Mantenimiento Proceso',
    familia: 'Técnico B C',
    descripcion: 'Mantención de equipos.',
    headcount: 1,
    prioridad: 'normal',
    plantaNombre: 'Planta',
  });
});

async function completar() {
  const u = userEvent.setup();
  await u.type(screen.getByLabelText(/Nombre completo/), 'Camila Rojas');
  await u.type(screen.getByLabelText(/Correo/), 'camila@correo.test');
  await u.type(screen.getByLabelText(/Teléfono/), '+56900000000');
  await u.selectOptions(screen.getByLabelText(/Vacante de interés/), 'Técnico Mantenimiento Proceso');
  await u.upload(screen.getByLabelText(/Currículum/), new File(['%PDF-1.4'], 'cv.pdf', { type: 'application/pdf' }));
  await u.click(screen.getByRole('checkbox'));
  return u;
}

describe('PostularPage', () => {
  it('valida los campos obligatorios', async () => {
    renderEn(<PostularPage />, { ruta: '/postular' });
    await userEvent.click(screen.getByRole('button', { name: 'Enviar postulación' }));
    expect(screen.getByText('Ingresa un correo válido')).toBeInTheDocument();
    expect(screen.getByText('Adjunta tu CV en PDF o Word')).toBeInTheDocument();
    expect(screen.getByText('Debes aceptar el tratamiento de tus datos')).toBeInTheDocument();
  });

  it('envía la postulación y muestra el código de referencia', async () => {
    renderEn(<PostularPage />, { ruta: '/postular' });
    const u = await completar();
    await u.click(screen.getByRole('button', { name: 'Enviar postulación' }));
    await waitFor(() => expect(api.crear).toHaveBeenCalledWith(expect.objectContaining({ cargo: 'Técnico Mantenimiento Proceso', consentimiento: true }), '', ''));
    expect(await screen.findByText(/ABC12345/)).toBeInTheDocument();
    expect(screen.getByText(/Recibimos tu postulación/)).toBeInTheDocument();
  });

  it('preselecciona la vacante desde la URL', () => {
    renderEn(<PostularPage />, { ruta: '/postular?cargo=T%C3%A9cnico%20Mantenimiento%20Proceso' });
    expect(screen.getByLabelText(/Vacante de interés/)).toHaveValue('Técnico Mantenimiento Proceso');
    expect(screen.getByText(/Tipo de cargo:/)).toHaveTextContent('Técnico B C');
  });

  it('bloquea el formulario si la vacante no existe', async () => {
    empleos.obtener.mockRejectedValueOnce(new Error('404'));
    renderEn(<PostularPage />, { ruta: '/postular/r1', patron: '/postular/:requisicionId' });
    expect(await screen.findByText(/vacante no está disponible/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Enviar postulación' })).not.toBeInTheDocument();
  });

  it('no muestra avisos de demostración', () => {
    renderEn(<PostularPage />, { ruta: '/postular' });
    expect(screen.queryByText(/datos ficticios/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/no envíes información personal real/i)).not.toBeInTheDocument();
  });

  it('muestra el error del backend', async () => {
    api.crear.mockRejectedValue(new ErrorApi(400, 'Datos inválidos', { correo: 'Correo inválido' }));
    renderEn(<PostularPage />, { ruta: '/postular' });
    const u = await completar();
    await u.click(screen.getByRole('button', { name: 'Enviar postulación' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Datos inválidos');
  });
});
