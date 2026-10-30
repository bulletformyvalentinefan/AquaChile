import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ErrorApi } from '../api/cliente';
import { CANDIDATO, renderEn } from '../test/utils';
import { CandidatoFormPage } from './CandidatoFormPage';

const api = vi.hoisted(() => ({
  listar: vi.fn(),
  obtener: vi.fn(),
  crear: vi.fn(),
  actualizar: vi.fn(),
}));

vi.mock('../api/candidatos', () => ({ apiCandidatos: api }));

beforeEach(() => {
  vi.clearAllMocks();
  api.obtener.mockResolvedValue(CANDIDATO);
  api.crear.mockResolvedValue(CANDIDATO);
  api.actualizar.mockResolvedValue(CANDIDATO);
});

const editando = { ruta: '/candidatos/c1', patron: '/candidatos/:id' };

async function completarFormulario() {
  const u = userEvent.setup();
  await u.type(screen.getByLabelText(/Nombre/), 'María Ejemplo');
  await u.type(screen.getByLabelText(/Correo/), 'maria@correo.test');
  await u.type(screen.getByLabelText(/Teléfono/), '+56 9 2222 2222');
  await u.type(screen.getByLabelText(/Cargo al que postula/), 'Ingeniera de procesos');
  await u.selectOptions(screen.getByLabelText(/Familia de cargo/), 'Profesional B C');
  return u;
}

describe('CandidatoFormPage', () => {
  it('registra un candidato y vuelve al listado', async () => {
    renderEn(<CandidatoFormPage />, { ruta: '/candidatos/nuevo' });
    const u = await completarFormulario();
    await u.click(screen.getByRole('button', { name: 'Guardar candidato' }));

    await waitFor(() =>
      expect(api.crear).toHaveBeenCalledWith({
        nombre: 'María Ejemplo',
        correo: 'maria@correo.test',
        telefono: '+56 9 2222 2222',
        cargo: 'Ingeniera de procesos',
        familia: 'Profesional B C',
      }),
    );
  });

  it('muestra las validaciones si se envía vacío', async () => {
    renderEn(<CandidatoFormPage />, { ruta: '/candidatos/nuevo' });
    await userEvent.click(screen.getByRole('button', { name: 'Guardar candidato' }));

    expect(screen.getByText('El nombre debe tener al menos 3 caracteres')).toBeInTheDocument();
    expect(screen.getByText('Ingresa un correo válido')).toBeInTheDocument();
    expect(screen.getByText('Usa el formato +56 9 XXXX XXXX')).toBeInTheDocument();
    expect(screen.getByText('Ingresa el cargo')).toBeInTheDocument();
    expect(screen.getByText('Selecciona una familia de cargo')).toBeInTheDocument();
    expect(screen.getByLabelText(/Correo/)).toHaveAttribute('aria-invalid', 'true');
    expect(api.crear).not.toHaveBeenCalled();
  });

  it('carga y edita un candidato existente', async () => {
    renderEn(<CandidatoFormPage />, editando);
    expect(await screen.findByDisplayValue('Pedro Ficticio')).toBeInTheDocument();
    expect(screen.getByDisplayValue('pedro@correo.test')).toBeInTheDocument();

    const u = userEvent.setup();
    const cargo = screen.getByLabelText(/Cargo al que postula/);
    await u.clear(cargo);
    await u.type(cargo, 'Supervisor de turno');
    await u.click(screen.getByRole('button', { name: 'Guardar candidato' }));

    await waitFor(() => expect(api.actualizar).toHaveBeenCalledWith('c1', expect.objectContaining({ cargo: 'Supervisor de turno' })));
  });

  it('muestra los errores de campo que devuelve el backend', async () => {
    api.crear.mockRejectedValue(new ErrorApi(409, 'Ya existe un candidato con ese correo', { correo: 'Ya existe un candidato con ese correo' }));
    renderEn(<CandidatoFormPage />, { ruta: '/candidatos/nuevo' });
    const u = await completarFormulario();
    await u.click(screen.getByRole('button', { name: 'Guardar candidato' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Ya existe un candidato con ese correo');
    expect(screen.getByLabelText(/Correo/)).toHaveAttribute('aria-invalid', 'true');
    expect(document.getElementById('correo-error')).toHaveTextContent('Ya existe un candidato con ese correo');
  });

  it('avisa si el candidato a editar no existe', async () => {
    api.obtener.mockRejectedValue(new ErrorApi(404, 'Candidato no encontrado'));
    renderEn(<CandidatoFormPage />, editando);

    expect(await screen.findByRole('alert')).toHaveTextContent('Candidato no encontrado');
    expect(screen.getByRole('link', { name: 'Volver al listado' })).toBeInTheDocument();
  });

  it('no permite editar a jefatura', () => {
    renderEn(<CandidatoFormPage />, { ruta: '/candidatos/nuevo', rol: 'jefatura' });
    expect(screen.getByRole('alert')).toHaveTextContent('No tienes permisos');
    expect(screen.queryByLabelText(/Nombre/)).not.toBeInTheDocument();
  });
});
