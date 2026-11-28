import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { PropuestaCard } from './PropuestaCard';
import type { PropuestaAccion } from '../../lib/tiposAsistente';

const propuesta: PropuestaAccion = {
  accionId: 'a1',
  herramienta: 'mover_planner',
  resumen: 'Mover la solicitud a Entrevista Realizada',
  detalle: { solicitudId: 's1', etapa: 'Entrevista Realizada' },
  expiraEn: '2099-01-01T00:00:00Z',
};

describe('PropuestaCard', () => {
  it('muestra resumen, chips legibles, microcopy y botones', () => {
    render(
      <PropuestaCard propuesta={propuesta} pendiente resolviendo={false} onResolver={vi.fn()} />,
    );

    expect(screen.getByText('Acción propuesta')).toBeInTheDocument();
    expect(screen.getByText('Pendiente')).toBeInTheDocument();
    expect(screen.getByText('Mover la solicitud a Entrevista Realizada')).toBeInTheDocument();
    expect(screen.getByText('Solicitud')).toBeInTheDocument();
    expect(screen.getByText('Entrevista Realizada')).toBeInTheDocument();
    expect(screen.getByText('Esto modificará datos del proceso.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^Permitir:/ })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^Denegar:/ })).toBeInTheDocument();

    // El JSON solo vive dentro del detalle técnico colapsado.
    const tecnico = screen.getByText('Detalle técnico').closest('details');
    expect(tecnico).not.toHaveAttribute('open');
  });

  it('avisa al resolver permitiendo o denegando', async () => {
    const onResolver = vi.fn();
    render(
      <PropuestaCard propuesta={propuesta} pendiente resolviendo={false} onResolver={onResolver} />,
    );

    await userEvent.click(screen.getByRole('button', { name: /^Permitir:/ }));
    expect(onResolver).toHaveBeenLastCalledWith(true);

    await userEvent.click(screen.getByRole('button', { name: /^Denegar:/ }));
    expect(onResolver).toHaveBeenLastCalledWith(false);
  });

  it('deshabilita los botones y muestra spinner mientras resuelve', () => {
    render(
      <PropuestaCard propuesta={propuesta} pendiente resolviendo onResolver={vi.fn()} />,
    );

    expect(screen.getByRole('button', { name: /^Permitir:/ })).toBeDisabled();
    expect(screen.getByRole('button', { name: /^Denegar:/ })).toBeDisabled();
    expect(screen.getByText('Permitiendo…')).toBeInTheDocument();
  });

  it('pasa de Pendiente a Cancelada tras denegar', async () => {
    const { rerender } = render(
      <PropuestaCard propuesta={propuesta} pendiente resolviendo={false} onResolver={vi.fn()} />,
    );

    await userEvent.click(screen.getByRole('button', { name: /^Denegar:/ }));
    rerender(
      <PropuestaCard propuesta={propuesta} pendiente={false} resolviendo={false} onResolver={vi.fn()} />,
    );

    expect(screen.getByText('Cancelada')).toBeInTheDocument();
    expect(screen.getByText('Esta acción ya fue cancelada.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^Permitir:/ })).not.toBeInTheDocument();
  });

  it('distingue una acción ejecutada de una cancelada', () => {
    const { rerender } = render(
      <PropuestaCard
        propuesta={propuesta}
        pendiente={false}
        resolviendo={false}
        estado="ejecutada"
        onResolver={vi.fn()}
      />,
    );
    expect(screen.getByText('Ejecutada')).toBeInTheDocument();
    expect(screen.getByText('Esta acción ya fue ejecutada.')).toBeInTheDocument();

    rerender(
      <PropuestaCard
        propuesta={propuesta}
        pendiente={false}
        resolviendo={false}
        estado="cancelada"
        onResolver={vi.fn()}
      />,
    );
    expect(screen.getByText('Cancelada')).toBeInTheDocument();
    expect(screen.getByText('Esta acción ya fue cancelada.')).toBeInTheDocument();
  });

  it('expira por fecha aunque el backend aún la marque pendiente', () => {
    render(
      <PropuestaCard
        propuesta={{ ...propuesta, expiraEn: '2020-01-01T00:00:00Z' }}
        pendiente
        resolviendo={false}
        onResolver={vi.fn()}
      />,
    );
    expect(screen.getByText('Expirada')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^Permitir:/ })).not.toBeInTheDocument();
  });

  it('muestra el estado persistido de cancelada o expirada', () => {
    const { rerender } = render(
      <PropuestaCard
        propuesta={propuesta}
        pendiente={false}
        resolviendo={false}
        estado="cancelada"
        onResolver={vi.fn()}
      />,
    );
    expect(screen.getByText('Cancelada')).toBeInTheDocument();

    rerender(
      <PropuestaCard
        propuesta={propuesta}
        pendiente={false}
        resolviendo={false}
        estado="expirada"
        onResolver={vi.fn()}
      />,
    );
    expect(screen.getByText('Expirada')).toBeInTheDocument();
    expect(screen.getByText('La propuesta expiró. Pídela de nuevo.')).toBeInTheDocument();
  });

  it('tolera un detalle vacío sin romper', () => {
    render(
      <PropuestaCard
        propuesta={{ ...propuesta, detalle: {} }}
        pendiente
        resolviendo={false}
        onResolver={vi.fn()}
      />,
    );
    expect(screen.getByText('Acción propuesta')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^Permitir:/ })).toBeInTheDocument();
  });
});
