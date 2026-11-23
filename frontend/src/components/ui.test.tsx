import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Button, toneEstado } from './ui';

describe('toneEstado', () => {
  it('asigna un tono semántico por estado sin distinguir mayúsculas', () => {
    expect(toneEstado('Pendiente')).toBe('pendiente');
    expect(toneEstado('EN PROCESO')).toBe('proceso');
    expect(toneEstado('Finalizada')).toBe('exito');
    expect(toneEstado('rechazada')).toBe('rechazo');
    expect(toneEstado('borrador')).toBe('neutral');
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
