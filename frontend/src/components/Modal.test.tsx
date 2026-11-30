import { fireEvent, render, screen } from '@testing-library/react';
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

it('cierra al hacer clic fuera y mantiene el foco dentro del diálogo', async () => {
  const cerrar = vi.fn();
  const { container } = render(
    <Modal titulo="Confirmar" cerrar={cerrar}>
      <button>Uno</button>
      <button>Dos</button>
    </Modal>,
  );

  fireEvent.mouseDown(container.firstElementChild!);
  expect(cerrar).toHaveBeenCalledTimes(1);

  await userEvent.tab();
  expect(screen.getByRole('button', { name: 'Dos' })).toHaveFocus();
  await userEvent.tab();
  expect(screen.getByRole('button', { name: 'Uno' })).toHaveFocus();
  await userEvent.tab({ shift: true });
  expect(screen.getByRole('button', { name: 'Dos' })).toHaveFocus();
});
