import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, expect, it, vi } from 'vitest';
import { AsistenteWidget } from './AsistenteWidget';

afterEach(() => {
  vi.unstubAllGlobals();
  sessionStorage.clear();
});

it.each(['publico', 'interno'] as const)('continúa el chat %s con catorce mensajes guardados', async (modo) => {
  const historial = Array.from({ length: 14 }, (_, i) => ({
    id: String(i), rol: i % 2 ? 'asistente' : 'usuario', texto: `Mensaje ${i}`,
  }));
  sessionStorage.setItem(`asistente:${modo}:general`, JSON.stringify(historial));
  const fetchMock = vi.fn().mockResolvedValue({
    ok: true, status: 200, json: async () => ({ respuesta: 'Seguimos conversando.', modelo: 'test' }),
  });
  vi.stubGlobal('fetch', fetchMock);
  render(<MemoryRouter><AsistenteWidget modo={modo} /></MemoryRouter>);
  await userEvent.click(screen.getByRole('button', { name: 'Abrir asistente Salmi' }));
  await userEvent.type(screen.getByLabelText('Mensaje para Salmi'), 'Continuar');
  await userEvent.click(screen.getByRole('button', { name: 'Enviar mensaje' }));
  expect(await screen.findByText('Seguimos conversando.')).toBeInTheDocument();
  expect(JSON.parse(fetchMock.mock.calls[0][1].body).historial).toEqual(
    historial.slice(-12).map(({ rol, texto }) => ({ rol, texto })),
  );
  await userEvent.type(screen.getByLabelText('Mensaje para Salmi'), 'Otra pregunta');
  await userEvent.click(screen.getByRole('button', { name: 'Enviar mensaje' }));
  expect(JSON.parse(fetchMock.mock.calls[1][1].body).historial).toHaveLength(12);
  expect(screen.queryByRole('alert')).not.toBeInTheDocument();
});
