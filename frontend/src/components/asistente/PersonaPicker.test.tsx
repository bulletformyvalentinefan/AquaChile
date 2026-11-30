import { fireEvent, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { renderEn } from '../../test/utils';
import { PersonaPicker } from './PersonaPicker';

const candidatos = vi.hoisted(() => ({ listar: vi.fn() }));
const solicitudes = vi.hoisted(() => ({ listar: vi.fn() }));
vi.mock('../../api/candidatos', () => ({ apiCandidatos: candidatos }));
vi.mock('../../api/solicitudes', () => ({ apiSolicitudes: solicitudes }));

const CANDIDATO = { id: 'c1', nombre: 'Pedro Ficticio', correo: 'p@test.cl', telefono: '+56 9 1', cargo: 'Operador', familia: 'Operativo', creadoEn: '', actualizadoEn: '' };
const SOLICITUD = { id: 's1', candidatoNombre: 'Ana Pérez', cargo: 'Operador', estado: 'Pendiente', etapaPlanner: 'Evaluación Recibida', responsableNombre: null };

describe('PersonaPicker', () => {
  it('busca candidatos y solicitudes y elige una persona', async () => {
    candidatos.listar.mockResolvedValue([CANDIDATO]);
    solicitudes.listar.mockResolvedValue([SOLICITUD]);
    const elegir = vi.fn();
    renderEn(<PersonaPicker cerrar={() => {}} onElegir={elegir} />, { rol: 'analista' });

    expect(await screen.findByText('Pedro Ficticio')).toBeInTheDocument();
    expect(screen.getByText('Ana Pérez')).toBeInTheDocument();
    fireEvent.click(screen.getByText('Pedro Ficticio'));
    expect(elegir).toHaveBeenCalledWith({ candidatoId: 'c1' });
    fireEvent.click(screen.getByText('Ana Pérez'));
    expect(elegir).toHaveBeenCalledWith({ solicitudId: 's1' });

    fireEvent.change(screen.getByLabelText('Buscar persona'), { target: { value: 'ana' } });
    await waitFor(() => expect(candidatos.listar).toHaveBeenLastCalledWith('ana', { limit: 6 }));
  });

  it('para jefatura solo muestra solicitudes', async () => {
    solicitudes.listar.mockResolvedValue([SOLICITUD]);
    renderEn(<PersonaPicker cerrar={() => {}} onElegir={() => {}} />, { rol: 'jefatura' });
    expect(await screen.findByText('Ana Pérez')).toBeInTheDocument();
    expect(candidatos.listar).not.toHaveBeenCalled();
    expect(screen.getByText(/Elige una de tus solicitudes/)).toBeInTheDocument();
  });

  it('muestra el error de búsqueda', async () => {
    solicitudes.listar.mockRejectedValue(new Error('No se pudo conectar'));
    renderEn(<PersonaPicker cerrar={() => {}} onElegir={() => {}} />, { rol: 'analista' });
    expect(await screen.findByText('No se pudo conectar')).toBeInTheDocument();
  });
});
