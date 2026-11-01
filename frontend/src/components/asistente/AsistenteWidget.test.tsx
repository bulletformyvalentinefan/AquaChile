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

function renderWidget(modo: 'publico' | 'interno' = 'publico') {
  return render(
    <MemoryRouter>
      <AsistenteWidget modo={modo} />
    </MemoryRouter>,
  );
}

function ConContexto() {
  const { setContexto } = useAsistenteContexto();
  useEffect(() => {
    setContexto({ solicitudId: 's1', etiqueta: 'Lucas Prueba' });
  }, [setContexto]);
  return <AsistenteWidget modo="interno" />;
}

describe('AsistenteWidget público', () => {
  it('abre el panel y muestra el aviso de demo', async () => {
    renderWidget();
    await userEvent.click(screen.getByRole('button', { name: 'Abrir asistente Salmi' }));
    expect(screen.getByRole('dialog', { name: 'Asistente Salmi' })).toBeInTheDocument();
    expect(screen.getByText(/Entorno de desarrollo · datos ficticios/)).toBeInTheDocument();
    expect(screen.getByText(/Asistente de postulación/)).toBeInTheDocument();
  });

  it('envía una pregunta y muestra la respuesta', async () => {
    renderWidget();
    await userEvent.click(screen.getByRole('button', { name: 'Abrir asistente Salmi' }));
    await userEvent.type(screen.getByLabelText('Mensaje para Salmi'), '¿Cómo postulo?');
    await userEvent.click(screen.getByRole('button', { name: 'Enviar mensaje' }));

    expect(await screen.findByText('Puedes postular en /postular.')).toBeInTheDocument();
    expect(api.publico).toHaveBeenCalledWith('¿Cómo postulo?', []);
  });

  it('muestra un error de red sin perder el panel', async () => {
    api.publico.mockRejectedValue(new Error('No se pudo conectar con el servidor.'));
    renderWidget();
    await userEvent.click(screen.getByRole('button', { name: 'Abrir asistente Salmi' }));
    await userEvent.type(screen.getByLabelText('Mensaje para Salmi'), 'hola');
    await userEvent.click(screen.getByRole('button', { name: 'Enviar mensaje' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('No se pudo conectar con el servidor.');
  });

  it('usa un fallback determinístico al agotar la cuota', async () => {
    api.publico.mockRejectedValue(new ErrorApi(429, 'Demasiados mensajes.'));
    renderWidget();
    await userEvent.click(screen.getByRole('button', { name: 'Abrir asistente Salmi' }));
    await userEvent.type(screen.getByLabelText('Mensaje para Salmi'), 'hola');
    await userEvent.click(screen.getByRole('button', { name: 'Enviar mensaje' }));

    expect(await screen.findByText(/Alcanzaste el límite de consultas/)).toBeInTheDocument();
    expect(screen.getByText('Límite de uso alcanzado.')).toBeInTheDocument();
  });
});

describe('AsistenteWidget interno', () => {
  it('muestra el contexto de la ficha y envía el solicitudId', async () => {
    render(
      <MemoryRouter>
        <AsistenteProvider>
          <ConContexto />
        </AsistenteProvider>
      </MemoryRouter>,
    );

    await userEvent.click(screen.getByRole('button', { name: 'Abrir asistente Salmi' }));
    expect(screen.getByText('Contexto: Lucas Prueba')).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Resume la experiencia' }));
    expect(await screen.findByText('El perfil muestra 3 años de experiencia.')).toBeInTheDocument();
    expect(api.interno).toHaveBeenCalledWith('Resume la experiencia', [], { solicitudId: 's1', etiqueta: 'Lucas Prueba' });
  });

  it('no promete decisiones de contratación en el mensaje inicial', async () => {
    renderWidget('interno');
    await userEvent.click(screen.getByRole('button', { name: 'Abrir asistente Salmi' }));
    expect(screen.getByText(/No tomo decisiones de contratación/)).toBeInTheDocument();
  });
});
