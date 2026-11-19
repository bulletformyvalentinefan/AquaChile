import { screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ItemM365, ReunionM365, TareaM365 } from '../../lib/types';
import { renderEn } from '../../test/utils';
import { PanelPlannerM365, PanelSharePointM365, PanelTeamsM365 } from './PanelesM365';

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

const reunion: ReunionM365 = {
  id: 'r1',
  asunto: 'Entrevista Teams',
  inicio: '2026-11-20T14:00:00Z',
  fin: '2026-11-20T15:00:00Z',
  urlReunion: 'https://teams.microsoft.com/l/meetup-join/demo',
  urlWeb: null,
};

beforeEach(() => {
  vi.clearAllMocks();
  api.tareas.mockResolvedValue([tarea]);
  api.items.mockResolvedValue([item]);
  api.reuniones.mockResolvedValue([reunion]);
});

describe('Paneles M365', () => {
  it('muestra las tareas reales de Planner', async () => {
    renderEn(<PanelPlannerM365 />);

    expect(await screen.findByText('Entrevista psicolaboral')).toBeInTheDocument();
    expect(screen.getByText('Entrevista Agendada')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Abrir' })).toHaveAttribute('href', tarea.url);
  });

  it('muestra los archivos de SharePoint', async () => {
    renderEn(<PanelSharePointM365 />);

    expect(await screen.findByText('CV.pdf')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Abrir' })).toHaveAttribute('href', item.url);
  });

  it('muestra las reuniones de Teams', async () => {
    renderEn(<PanelTeamsM365 />);

    expect(await screen.findByText('Entrevista Teams')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Entrar a Teams' })).toHaveAttribute('href', reunion.urlReunion);
  });

  it('oculta los paneles a jefatura', async () => {
    const { container } = renderEn(<PanelPlannerM365 />, { rol: 'jefatura' });

    expect(container).toBeEmptyDOMElement();
    expect(api.tareas).not.toHaveBeenCalled();
  });

  it('muestra el error de forma discreta cuando Graph no responde', async () => {
    api.tareas.mockRejectedValueOnce(new Error('No se pudo conectar con Microsoft 365.'));
    renderEn(<PanelPlannerM365 />);

    expect(await screen.findByText('No se pudo conectar con Microsoft 365.')).toBeInTheDocument();
  });
});
