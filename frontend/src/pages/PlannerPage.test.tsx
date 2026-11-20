import { fireEvent, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { renderEn, solicitud } from '../test/utils';
import { PlannerPage } from './PlannerPage';

const api = vi.hoisted(() => ({ listar: vi.fn(), moverPlanner: vi.fn() }));
vi.mock('../api/solicitudes', () => ({ apiSolicitudes: api }));
const apiM365 = vi.hoisted(() => ({ agendar: vi.fn() }));
vi.mock('../api/m365', () => ({ apiM365 }));

const pendiente = solicitud({
  id: 's1',
  estado: 'Pendiente',
  etapaPlanner: 'Evaluación Recibida',
  responsableId: '00000000-0000-4000-8000-000000000003',
  responsableNombre: 'Elena Evaluadora',
});

beforeEach(() => {
  vi.clearAllMocks();
  api.listar.mockResolvedValue([pendiente]);
  api.moverPlanner.mockResolvedValue(pendiente);
  apiM365.agendar.mockResolvedValue({ solicitud: pendiente, joinWebUrl: null });
});

describe('PlannerPage', () => {
  it('pide la fecha y persiste el movimiento al soltar en Entrevista Agendada', async () => {
    renderEn(<PlannerPage />, { ruta: '/planner' });

    const nombre = await screen.findByText('Pedro Ficticio');
    const card = nombre.closest('[draggable="true"]');
    expect(card).not.toBeNull();

    fireEvent.dragStart(card!);
    fireEvent.drop(screen.getByText('Entrevista Agendada').parentElement!);

    const fecha = await screen.findByLabelText('Fecha de entrevista');
    fireEvent.change(fecha, { target: { value: '2026-11-10' } });
    await userEvent.click(screen.getByRole('button', { name: 'Guardar' }));

    await waitFor(() => expect(apiM365.agendar).toHaveBeenCalledWith('s1', '2026-11-10', '10:00'));
  });

  it('muestra el error del servidor cuando la transición no es válida', async () => {
    api.moverPlanner.mockRejectedValueOnce(new Error('Solo un administrador puede retroceder una etapa'));
    renderEn(<PlannerPage />, { ruta: '/planner' });

    const nombre = await screen.findByText('Pedro Ficticio');
    fireEvent.dragStart(nombre.closest('[draggable="true"]')!);
    fireEvent.drop(screen.getByText('Informe enviado').parentElement!);

    expect(await screen.findByRole('alert')).toHaveTextContent('Solo un administrador puede retroceder una etapa');
  });
});
