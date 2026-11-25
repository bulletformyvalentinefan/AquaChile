import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { renderEn } from '../test/utils';
import { PlantillasPage } from './PlantillasPage';

const api = vi.hoisted(() => ({
  listar: vi.fn(),
  guardar: vi.fn(),
  eliminar: vi.fn(),
}));
vi.mock('../api/plantillas', () => ({ apiPlantillas: api }));

const plantilla = {
  clave: 'postulacion_recibida',
  nombre: 'Postulación recibida',
  variables: ['nombre', 'cargo'],
  ejemplo: 'Hola {{nombre}},\n\nRecibimos tu postulación.',
  asunto: '',
  cuerpo: '',
  actualizadoEn: '',
  actualizadoPor: null,
  personalizada: false,
};

beforeEach(() => {
  vi.clearAllMocks();
  api.listar.mockResolvedValue([plantilla]);
  api.guardar.mockResolvedValue({ ...plantilla, asunto: 'Hola', cuerpo: 'Cuerpo', personalizada: true });
});

describe('PlantillasPage', () => {
  it('lista las plantillas y guarda un override', async () => {
    renderEn(<PlantillasPage />);
    expect(await screen.findByText('Postulación recibida')).toBeInTheDocument();
    await userEvent.click(screen.getByText('Postulación recibida'));

    const asunto = await screen.findByLabelText(/Asunto/);
    await userEvent.clear(asunto);
    await userEvent.type(asunto, 'Hola');
    await userEvent.click(screen.getByRole('button', { name: 'Guardar plantilla' }));

    await waitFor(() => expect(api.guardar).toHaveBeenCalledWith('postulacion_recibida', 'Hola', expect.any(String)));
    expect(await screen.findByText('Plantilla "Postulación recibida" guardada.')).toBeInTheDocument();
  });
});
