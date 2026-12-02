import { screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { renderEn } from '../test/utils';
import { AuditoriaPage } from './AuditoriaPage';

const api = vi.hoisted(() => ({ listar: vi.fn() }));
vi.mock('../api/auditoria', () => ({ apiAuditoria: api }));

beforeEach(() => {
  vi.clearAllMocks();
  api.listar.mockResolvedValue([{
    id: 'a1',
    actorId: 'u1',
    actorNombre: 'Ana Analista',
    actorRol: 'analista',
    entidad: 'solicitud',
    entidadId: 's1',
    accion: 'estado_cambiado',
    datos: { estado: 'En proceso' },
    creadoEn: '2026-11-20T12:00:00Z',
  }]);
});

describe('AuditoriaPage', () => {
  it('muestra actor, acción y enlace al caso', async () => {
    renderEn(<AuditoriaPage />, { ruta: '/auditoria' });
    expect(await screen.findByText('Ana Analista')).toBeInTheDocument();
    expect(screen.getByText('Estado cambiado')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Ver' })).toHaveAttribute('href', '/solicitudes/s1');
  });
});
