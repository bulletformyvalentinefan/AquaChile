import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ErrorApi } from '../api/cliente';
import { CANDIDATO, renderEn } from '../test/utils';
import { CandidatoFormPage } from './CandidatoFormPage';

const api = vi.hoisted(() => ({ obtener: vi.fn(), crear: vi.fn(), actualizar: vi.fn() }));
vi.mock('../api/candidatos', () => ({ apiCandidatos: api }));

beforeEach(() => {
  vi.clearAllMocks();
  api.obtener.mockResolvedValue(CANDIDATO);
  api.crear.mockResolvedValue(CANDIDATO);
  api.actualizar.mockResolvedValue(CANDIDATO);
});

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
  it('registra un candidato', async () => {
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

  it('muestra los errores al enviar vacío', async () => {
    renderEn(<CandidatoFormPage />, { ruta: '/candidatos/nuevo' });
    await userEvent.click(screen.getByRole('button', { name: 'Guardar candidato' }));

    expect(screen.getByText('Ingresa un correo válido')).toBeInTheDocument();
    expect(screen.getByText('Usa el formato +56 9 XXXX XXXX')).toBeInTheDocument();
    expect(api.crear).not.toHaveBeenCalled();
  });

  it('edita un candidato existente', async () => {
    renderEn(<CandidatoFormPage />, { ruta: '/candidatos/c1', patron: '/candidatos/:id' });
    expect(await screen.findByDisplayValue('Pedro Ficticio')).toBeInTheDocument();

    const u = userEvent.setup();
    const cargo = screen.getByLabelText(/Cargo al que postula/);
    await u.clear(cargo);
    await u.type(cargo, 'Supervisor');
    await u.click(screen.getByRole('button', { name: 'Guardar candidato' }));

    await waitFor(() => expect(api.actualizar).toHaveBeenCalledWith('c1', expect.objectContaining({ cargo: 'Supervisor' })));
  });

  it('muestra el error del backend', async () => {
    api.crear.mockRejectedValue(new ErrorApi(409, 'Ya existe un candidato con ese correo', { correo: 'Ya existe un candidato con ese correo' }));
    renderEn(<CandidatoFormPage />, { ruta: '/candidatos/nuevo' });
    const u = await completarFormulario();
    await u.click(screen.getByRole('button', { name: 'Guardar candidato' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Ya existe un candidato con ese correo');
  });

  it('no permite editar a jefatura', () => {
    renderEn(<CandidatoFormPage />, { ruta: '/candidatos/nuevo', rol: 'jefatura' });
    expect(screen.getByRole('alert')).toHaveTextContent('No tienes permisos');
    expect(screen.queryByLabelText(/Nombre/)).not.toBeInTheDocument();
  });
});
