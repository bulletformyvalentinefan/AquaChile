import { fireEvent, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { renderEn, solicitud } from '../test/utils';
import { PlannerPage } from './PlannerPage';

const api = vi.hoisted(() => ({ listar: vi.fn(), moverPlanner: vi.fn() }));
vi.mock('../api/solicitudes', () => ({ apiSolicitudes: api }));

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
});

describe('PlannerPage', () => {
  it('pide la fecha y persiste el movimiento al soltar en Entrevista Agendada', async () => {
    renderEn(<PlannerPage />, { ruta: '/planner' });
