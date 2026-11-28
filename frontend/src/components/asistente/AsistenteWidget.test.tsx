import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useEffect } from 'react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ErrorApi } from '../../api/cliente';
import { AsistenteProvider, useAsistenteContexto } from './AsistenteContexto';
import { AsistenteWidget } from './AsistenteWidget';

const api = vi.hoisted(() => ({ publico: vi.fn(), interno: vi.fn() }));
vi.mock('../../api/asistente', () => ({ apiAsistente: api }));
beforeEach(() => {
  vi.clearAllMocks();
  sessionStorage.clear();
  api.publico.mockResolvedValue({ respuesta: 'Puedes postular en /postular.', modelo: 'test' });
  api.interno.mockResolvedValue({ respuesta: 'El perfil muestra 3 años de experiencia.', modelo: 'test' });
});

const renderWidget = (modo: 'publico' | 'interno' = 'publico') =>
  render(<MemoryRouter><AsistenteWidget modo={modo} /></MemoryRouter>);

function ConContexto() {
  const { setContexto } = useAsistenteContexto();
  useEffect(() => {
    setContexto({ solicitudId: 's1', etiqueta: 'Lucas Prueba', detalles: [{ etiqueta: 'Cargo', valor: 'Técnico de mantención' }] });
  }, [setContexto]);
  return <AsistenteWidget modo="interno" />;
}

function ConCarpeta() {
  const { setContexto } = useAsistenteContexto();
  useEffect(() => {
    setContexto({ tipo: 'carpeta', solicitudId: 's1', etiqueta: 'Carpeta de Lucas Prueba' });
  }, [setContexto]);
  return <AsistenteWidget modo="interno" />;
}

describe('AsistenteWidget', () => {
  it('abre el panel público con un saludo breve', async () => {
    renderWidget();
    await userEvent.click(screen.getByRole('button', { name: 'Abrir asistente Salmi' }));
    expect(screen.getByRole('dialog', { name: 'Asistente Salmi' })).toBeInTheDocument();
  });

  it('muestra preguntas típicas junto al campo de escritura', async () => {
    renderWidget();
    await userEvent.click(screen.getByRole('button', { name: 'Abrir asistente Salmi' }));
    const campo = screen.getByLabelText('Mensaje para Salmi');
    const formulario = campo.closest('form');
    expect(formulario).toContainElement(screen.getByRole('button', { name: '¿Qué cargos hay?' }));
    expect(formulario).toContainElement(screen.getByRole('button', { name: '¿Hacen prácticas?' }));
  });

  it('envía una pregunta y muestra la respuesta', async () => {
    renderWidget();
    await userEvent.click(screen.getByRole('button', { name: 'Abrir asistente Salmi' }));
    await userEvent.type(screen.getByLabelText('Mensaje para Salmi'), '¿Cómo postulo?');
    await userEvent.click(screen.getByRole('button', { name: 'Enviar mensaje' }));
    expect(await screen.findByText('Puedes postular en /postular.')).toBeInTheDocument();
  });

  it('usa el fallback al agotar la cuota', async () => {
    api.publico.mockRejectedValue(new ErrorApi(429, 'Demasiados mensajes.'));
    renderWidget();
    await userEvent.click(screen.getByRole('button', { name: 'Abrir asistente Salmi' }));
    await userEvent.type(screen.getByLabelText('Mensaje para Salmi'), 'hola');
    await userEvent.click(screen.getByRole('button', { name: 'Enviar mensaje' }));
    expect(await screen.findByText(/Alcanzaste el límite de consultas/)).toBeInTheDocument();
  });

  it('muestra el contexto de la ficha en el panel interno', async () => {
    render(<MemoryRouter><AsistenteProvider><ConContexto /></AsistenteProvider></MemoryRouter>);
    await userEvent.click(screen.getByRole('button', { name: 'Abrir asistente Salmi' }));
    expect(screen.getByText('Contexto: Lucas Prueba')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Resume la experiencia' }));
    expect(await screen.findByText('El perfil muestra 3 años de experiencia.')).toBeInTheDocument();
  });

  it('usa sugerencias de carpeta cuando hay archivos en contexto', async () => {
    render(<MemoryRouter><AsistenteProvider><ConCarpeta /></AsistenteProvider></MemoryRouter>);
    await userEvent.click(screen.getByRole('button', { name: 'Abrir asistente Salmi' }));
    expect(await screen.findByRole('button', { name: 'Resume los archivos' })).toBeInTheDocument();
    expect(screen.getByText('Contexto: Carpeta de Lucas Prueba')).toBeInTheDocument();
  });
});
