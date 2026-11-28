import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';
import { Modal } from './Modal';

it('es un diálogo accesible, enfoca el primer control y cierra con Escape', async () => {
  const cerrar = vi.fn();
  render(<Modal titulo="Aceptar a Camila" cerrar={cerrar}><button>Aceptar</button></Modal>);

  expect(screen.getByRole('dialog', { name: 'Aceptar a Camila' })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Aceptar' })).toHaveFocus();
  await userEvent.keyboard('{Escape}');
  expect(cerrar).toHaveBeenCalledOnce();
});
