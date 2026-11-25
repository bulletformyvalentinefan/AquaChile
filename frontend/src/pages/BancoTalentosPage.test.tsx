import { screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { renderEn } from '../test/utils';
import { BancoTalentosPage } from './BancoTalentosPage';

const api = vi.hoisted(() => ({ listar: vi.fn() }));
vi.mock('../api/candidatos', () => ({ apiCandidatos: api }));

beforeEach(() => {
  vi.clearAllMocks();
  api.listar.mockResolvedValue([{
    id: 'c1', nombre: 'Ana Pérez', correo: 'ana@correo.test', telefono: '+56 9 1111 1111',
    cargo: 'Soldadora', familia: 'Técnico A', tags: ['soldadura', 'turnos'],
    creadoEn: '2026-10-01T00:00:00Z', actualizadoEn: '2026-10-01T00:00:00Z',
  }]);
});

describe('BancoTalentosPage', () => {
  it('muestra candidatos y sus tags', async () => {
    renderEn(<BancoTalentosPage />);
    expect(await screen.findByText('Ana Pérez')).toBeInTheDocument();
    expect(screen.getAllByText('soldadura').length).toBeGreaterThan(0);
    expect(screen.getAllByText('turnos').length).toBeGreaterThan(0);
  });
});
