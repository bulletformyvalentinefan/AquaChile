import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { EstadoM365, ItemM365, ReunionM365, TareaM365 } from '../lib/types';
import { renderEn } from '../test/utils';
import { M365Page } from './M365Page';

const api = vi.hoisted(() => ({
  estado: vi.fn(),
  guardar: vi.fn(),
  probar: vi.fn(),
  tareas: vi.fn(),
  items: vi.fn(),
  reuniones: vi.fn(),
}));
vi.mock('../api/m365', () => ({ apiM365: api }));

const estado: EstadoM365 = {
  modo: 'mock',
  credencialesConfiguradas: false,
  workspace: {
    id: 1,
    nombre: 'AquaChile demo',
    tenantDominio: 'demo.onmicrosoft.com',
    siteId: 'sitio,uno,dos',
    driveId: 'drive-1',
    plannerGroupId: 'grupo-1',
    plannerPlanId: 'plan-1',
    organizerId: 'reclutamiento@demo.cl',
    creadoEn: '2026-11-19T00:00:00Z',
    actualizadoEn: '2026-11-19T00:00:00Z',
  },
};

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
  api.estado.mockResolvedValue(estado);
  api.guardar.mockResolvedValue(estado.workspace);
  api.probar.mockResolvedValue({
    ok: true,
    modo: 'mock',
    comprobaciones: [{ nombre: 'Sitio', ok: true, detalle: 'Sitio de demostración.' }],
  });
  api.tareas.mockResolvedValue([tarea]);
  api.items.mockResolvedValue([item]);
  api.reuniones.mockResolvedValue([reunion]);
});

describe('M365Page', () => {
  it('muestra el modo simulación y los datos leídos', async () => {
    renderEn(<M365Page />, { ruta: '/m365' });

    expect(await screen.findByText('Entrevista psicolaboral')).toBeInTheDocument();
    expect(screen.getByText('Simulación')).toBeInTheDocument();
    expect(screen.getByText('CV.pdf')).toBeInTheDocument();
    expect(screen.getByText('Entrevista Teams')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Abrir en Planner' })).toHaveAttribute('href', tarea.url);
  });

  it('solo el admin ve el formulario de configuración', async () => {
    renderEn(<M365Page />, { ruta: '/m365', rol: 'analista' });

    expect(await screen.findByText('Entrevista psicolaboral')).toBeInTheDocument();
    expect(screen.queryByLabelText('Site ID')).not.toBeInTheDocument();
    expect(screen.getByText('Microsoft 365')).toBeInTheDocument();
  });

  it('guarda el workspace y prueba la conexión', async () => {
    renderEn(<M365Page />, { ruta: '/m365' });

    await screen.findByDisplayValue('sitio,uno,dos');
    await userEvent.click(screen.getByRole('button', { name: 'Guardar workspace' }));

    await waitFor(() => expect(api.guardar).toHaveBeenCalledWith(expect.objectContaining({
      siteId: 'sitio,uno,dos',
      plannerPlanId: 'plan-1',
    })));

    await userEvent.click(screen.getByRole('button', { name: 'Probar conexión' }));
    expect(await screen.findByText(/Conexión OK/)).toBeInTheDocument();
    expect(screen.getByText(/Sitio de demostración/)).toBeInTheDocument();
  });

  it('oculta M365 a jefatura', async () => {
    renderEn(<M365Page />, { ruta: '/m365', rol: 'jefatura' });

    expect(await screen.findByRole('alert')).toHaveTextContent('No tienes permisos para ver Microsoft 365.');
    expect(api.estado).not.toHaveBeenCalled();
  });

  it('muestra el error cuando falla la carga inicial', async () => {
    api.estado.mockRejectedValueOnce(new Error('No se pudo conectar con el servidor.'));
    renderEn(<M365Page />, { ruta: '/m365' });

    expect(await screen.findByRole('alert')).toHaveTextContent('No se pudo conectar con el servidor.');
  });
});
