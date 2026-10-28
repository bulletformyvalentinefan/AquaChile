import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { Barras, Donut } from './charts';
import { Button, EstadoChip, Field, iniciales, Input } from './ui';

describe('Button', () => {
  it('ejecuta onClick y respeta disabled', async () => {
    const onClick = vi.fn();
    const { rerender } = render(<Button onClick={onClick}>Guardar</Button>);
    await userEvent.click(screen.getByRole('button', { name: 'Guardar' }));
    expect(onClick).toHaveBeenCalledTimes(1);

    rerender(
      <Button onClick={onClick} disabled>
        Guardar
      </Button>,
    );
    await userEvent.click(screen.getByRole('button', { name: 'Guardar' }));
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it('cambia estilos según la variante', () => {
    render(<Button variant="ghost">Cancelar</Button>);
    expect(screen.getByRole('button')).toHaveClass('border-ink');
  });
});

describe('Field', () => {
  it('asocia la etiqueta al input y muestra el error', () => {
    render(
      <Field label="CECO" htmlFor="ceco" required error="Obligatorio">
        <Input id="ceco" />
      </Field>,
    );
    expect(screen.getByLabelText(/CECO/)).toBeInTheDocument();
    expect(screen.getByText('Obligatorio')).toBeInTheDocument();
  });
});

describe('EstadoChip e iniciales', () => {
  it('destaca solo el estado final', () => {
    const { rerender } = render(<EstadoChip estado="Informe enviado" />);
    expect(screen.getByText('Informe enviado')).toHaveClass('bg-ink');
    rerender(<EstadoChip estado="Entrevista agendada" />);
    expect(screen.getByText('Entrevista agendada')).not.toHaveClass('bg-ink');
  });

  it('calcula iniciales sin tildes', () => {
    expect(iniciales('Belén del Río')).toBe('BD');
  });
});

describe('gráficos', () => {
  it('Donut muestra el total y porcentajes', () => {
    render(
      <Donut
        segmentos={[
          { label: 'A', valor: 3, color: '#000' },
          { label: 'B', valor: 1, color: '#999' },
        ]}
      />,
    );
    expect(screen.getByRole('img', { name: '4 evaluados' })).toBeInTheDocument();
    expect(screen.getByText(/\(75%\)/)).toBeInTheDocument();
  });

  it('Barras muestra externos e internos', () => {
    render(<Barras items={[{ label: 'Operativo', externos: 2, internos: 1 }]} />);
    expect(screen.getByText('ext 2 / int 1', { exact: false })).toBeInTheDocument();
  });
});
