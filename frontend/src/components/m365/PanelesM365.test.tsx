import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ItemM365, ReunionM365, TareaM365 } from '../../lib/types';
import { renderEn } from '../../test/utils';
import { AgendaTeamsM365, ListaSharePointM365, PlanPlannerM365 } from './PanelesM365';

const api = vi.hoisted(() => ({
  tareas: vi.fn(),
  items: vi.fn(),
  reuniones: vi.fn(),
}));
vi.mock('../../api/m365', () => ({ apiM365: api }));

const tarea: TareaM365 = {
  id: 't1',
  titulo: 'Entrevista psicolaboral',
  bucketId: 'b1',
  bucketNombre: 'Entrevista Agendada',
  porcentaje: 50,
  inicio: null,
  vencimiento: '2026-11-25T00:00:00Z',
  creado: '2026-11-19T00:00:00Z',
  url: 'https://tasks.office.com/demo/Home/Task/t1',
};

const item: ItemM365 = {
  id: 'i1',
  nombre: 'CV.pdf',
  esCarpeta: false,
  tamano: 1024,
  url: 'https://demo.sharepoint.com/CV.pdf',
  modificado: '2026-11-19T00:00:00Z',
};

const carpeta: ItemM365 = {
  id: 'i2',
  nombre: 'Documentos',
  esCarpeta: true,
  tamano: null,
  url: 'https://demo.sharepoint.com/Documentos',
  modificado: null,
};

const inicio = new Date(Date.now() + 24 * 60 * 60 * 1000);
const reunion: ReunionM365 = {
  id: 'r1',
  asunto: 'Entrevista Teams',
  inicio: inicio.toISOString(),
  fin: new Date(inicio.getTime() + 60 * 60 * 1000).toISOString(),
  urlReunion: 'https://teams.microsoft.com/l/meetup-join/demo',
  urlWeb: null,
};

beforeEach(() => {
  vi.clearAllMocks();
  api.tareas.mockResolvedValue([tarea]);
  api.items.mockResolvedValue([carpeta, item]);
  api.reuniones.mockResolvedValue([reunion]);
});

describe('Paneles M365', () => {
  it('muestra las próximas entrevistas con enlace a Teams', async () => {
    renderEn(<AgendaTeamsM365 />);

    expect(await screen.findByText('Entrevista Teams')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Entrar a Entrevista Teams' })).toHaveAttribute(
      'href',
      reunion.urlReunion,
    );
  });

  it('oculta las reuniones que ya terminaron', async () => {
    const pasada = new Date(Date.now() - 2 * 60 * 60 * 1000);
    api.reuniones.mockResolvedValue([
      {
        ...reunion,
        id: 'r0',
        asunto: 'Reunión pasada',
        inicio: pasada.toISOString(),
        fin: new Date(pasada.getTime() + 60 * 60 * 1000).toISOString(),
      },
      reunion,
    ]);
    renderEn(<AgendaTeamsM365 />);

    expect(await screen.findByText('Entrevista Teams')).toBeInTheDocument();
    expect(screen.queryByText('Reunión pasada')).not.toBeInTheDocument();
  });

  it('muestra las tareas reales de Planner con el diseño del tablero', async () => {
    renderEn(<PlanPlannerM365 />);

    expect(await screen.findByText('Entrevista psicolaboral')).toBeInTheDocument();
    expect(screen.getByText('Entrevista Agendada')).toBeInTheDocument();
    expect(screen.getByText('50%')).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: 'Abrir Entrevista psicolaboral en Microsoft Planner' }),
    ).toHaveAttribute('href', tarea.url);
  });

  it('lista SharePoint y permite entrar a una carpeta', async () => {
    const alEntrar = vi.fn();
    renderEn(<ListaSharePointM365 ruta="" alEntrar={alEntrar} />);

    expect(await screen.findByText('CV.pdf')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /CV\.pdf/ })).toHaveAttribute('href', item.url);

    await userEvent.click(screen.getByRole('button', { name: /Documentos/ }));
    expect(alEntrar).toHaveBeenCalledWith('Documentos');
  });

  it('oculta los paneles a jefatura', async () => {
    const { container } = renderEn(<PlanPlannerM365 />, { rol: 'jefatura' });

    expect(container).toBeEmptyDOMElement();
    expect(api.tareas).not.toHaveBeenCalled();
  });

  it('muestra el error de Graph al administrador cuando el plan falla', async () => {
    api.tareas.mockRejectedValueOnce(new Error('No se pudo conectar con Microsoft 365.'));
    renderEn(<PlanPlannerM365 />);

    expect(await screen.findByText('No se pudo conectar con Microsoft 365.')).toBeInTheDocument();
  });
});
