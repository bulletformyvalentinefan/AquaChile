import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Button, CardTitle, capitalizar, toneEstado } from './ui';

describe('capitalizar', () => {
  it('deja el estado visible con mayúscula inicial', () => {
    expect(capitalizar('aprobada')).toBe('Aprobada');
    expect(capitalizar('')).toBe('');
  });
});

describe('toneEstado', () => {
  it('asigna un tono semántico por estado sin distinguir mayúsculas', () => {
    expect(toneEstado('Pendiente')).toBe('pendiente');
    expect(toneEstado('EN PROCESO')).toBe('proceso');
    expect(toneEstado('Finalizada')).toBe('exito');
    expect(toneEstado('rechazada')).toBe('rechazo');
    expect(toneEstado('borrador')).toBe('neutral');
  });
});

describe('CardTitle', () => {
  it('muestra la descripción de la tarjeta', () => {
    render(<CardTitle title="Documentos" description="Lo que debe estar cargado antes de cerrar." />);
    expect(screen.getByText('Lo que debe estar cargado antes de cerrar.')).toBeInTheDocument();
  });
});

describe('Button', () => {
  it('se deshabilita y anuncia la carga con aria-busy', () => {
    render(<Button loading>Guardar</Button>);
    const boton = screen.getByRole('button', { name: 'Guardar' });
    expect(boton).toBeDisabled();
    expect(boton).toHaveAttribute('aria-busy', 'true');
  });

  it('sin loading queda habilitado y sin aria-busy', () => {
    render(<Button>Guardar</Button>);
    const boton = screen.getByRole('button', { name: 'Guardar' });
    expect(boton).toBeEnabled();
    expect(boton).not.toHaveAttribute('aria-busy');
  });
});
