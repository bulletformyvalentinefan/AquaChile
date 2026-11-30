import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { EstadoM365 } from '../lib/types';
import { renderEn } from '../test/utils';
import { M365Page } from './M365Page';

const api = vi.hoisted(() => ({
  estado: vi.fn(),
  guardar: vi.fn(),
  probar: vi.fn(),
}));
vi.mock('../api/m365', () => ({ apiM365: api }));

const estado: EstadoM365 = {
  credencialesConfiguradas: true,
  workspace: {
    id: 1,
    nombre: 'AquaChile demo',
    tenantDominio: 'demo.onmicrosoft.com',
    siteId: 'sitio,uno,dos',
    driveId: 'drive-1',
    plannerGroupId: 'grupo-1',
    plannerPlanId: 'plan-1',
    organizerId: 'reclutamiento@demo.cl',
    senderEmail: 'seleccion@demo.cl',
    creadoEn: '2026-11-19T00:00:00Z',
    actualizadoEn: '2026-11-19T00:00:00Z',
  },
};

beforeEach(() => {
  vi.clearAllMocks();
  api.estado.mockResolvedValue(estado);
  api.guardar.mockResolvedValue(estado.workspace);
  api.probar.mockResolvedValue({
    ok: true,
    comprobaciones: [{ nombre: 'Sitio', ok: true, detalle: 'Sitio de demostración.' }],
  });
});

describe('M365Page', () => {
  it('muestra el estado conectado y el formulario de workspace para admin', async () => {
    renderEn(<M365Page />, { ruta: '/m365' });

    expect(await screen.findByText('Graph conectado')).toBeInTheDocument();
    expect(screen.getByLabelText(/Site ID/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Guardar workspace' })).toBeInTheDocument();
  });

  it('oculta la configuración a los que no son admin', async () => {
    renderEn(<M365Page />, { ruta: '/m365', rol: 'analista' });

    expect(await screen.findByRole('alert')).toHaveTextContent('No tienes permisos para configurar Microsoft 365.');
    expect(api.estado).not.toHaveBeenCalled();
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

  it('permite crear el primer workspace cuando aún no existe', async () => {
    api.estado.mockResolvedValueOnce({ ...estado, workspace: null });
    renderEn(<M365Page />, { ruta: '/m365' });

    expect(await screen.findByLabelText(/Site ID/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Guardar workspace' })).toBeInTheDocument();
    expect(screen.getByText('Guarda el workspace primero.')).toBeInTheDocument();
  });

  it('no permite guardar mientras carga la configuración', async () => {
    let resolver!: (valor: EstadoM365) => void;
    api.estado.mockReturnValueOnce(new Promise<EstadoM365>((resolve) => { resolver = resolve; }));
    renderEn(<M365Page />, { ruta: '/m365' });

    expect(await screen.findByText('Cargando configuración…')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Guardar workspace' })).not.toBeInTheDocument();

    resolver(estado);
    expect(await screen.findByRole('button', { name: 'Guardar workspace' })).toBeInTheDocument();
  });

  it('muestra el error cuando falla la carga inicial', async () => {
    api.estado.mockRejectedValueOnce(new Error('No se pudo conectar con el servidor.'));
    renderEn(<M365Page />, { ruta: '/m365' });

    expect(await screen.findByRole('alert')).toHaveTextContent('No se pudo conectar con el servidor.');
    expect(screen.queryByRole('button', { name: 'Guardar workspace' })).not.toBeInTheDocument();
    expect(screen.getByText(/No se pudo cargar el workspace/)).toBeInTheDocument();
  });
});

describe('M365Page: errores y credenciales', () => {
  it('avisa cuando faltan credenciales en el servidor', async () => {
    api.estado.mockResolvedValueOnce({ ...estado, credencialesConfiguradas: false });
    renderEn(<M365Page />, { ruta: '/m365' });
    expect(await screen.findByText('Sin credenciales')).toBeInTheDocument();
    expect(screen.getByText(/Faltan las credenciales de Microsoft Graph/)).toBeInTheDocument();
  });

  it('muestra el error al guardar y al probar la conexión', async () => {
    api.guardar.mockRejectedValueOnce(new Error('No se pudo guardar'));
    api.probar.mockRejectedValueOnce(new Error('Graph no responde'));
    renderEn(<M365Page />, { ruta: '/m365' });

    await screen.findByDisplayValue('sitio,uno,dos');
    await userEvent.click(screen.getByRole('button', { name: 'Guardar workspace' }));
    expect(await screen.findByText('No se pudo guardar')).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Probar conexión' }));
    expect(await screen.findByText('Graph no responde')).toBeInTheDocument();
  });
});

describe('M365Page: edición de campos', () => {
  it('permite cambiar todos los ids del workspace', async () => {
    renderEn(<M365Page />, { ruta: '/m365' });
    const cambios: [RegExp, string][] = [
      [/Dominio del tenant/, 'nuevo.onmicrosoft.com'],
      [/Site ID/, 'sitio-nuevo'],
      [/Drive ID/, 'drive-nuevo'],
      [/Group ID de Planner/, 'grupo-nuevo'],
      [/Plan ID de Planner/, 'plan-nuevo'],
      [/Organizador de Teams/, 'otro@demo.cl'],
      [/Correo remitente/, 'remitente@demo.cl'],
    ];
    for (const [label, valor] of cambios) {
      const campo = await screen.findByLabelText(label);
      await userEvent.clear(campo);
      await userEvent.type(campo, valor);
    }
    await userEvent.click(screen.getByRole('button', { name: 'Guardar workspace' }));
    await waitFor(() => expect(api.guardar).toHaveBeenCalledWith(expect.objectContaining({
      tenantDominio: 'nuevo.onmicrosoft.com', siteId: 'sitio-nuevo', driveId: 'drive-nuevo',
    })));
  });
});
