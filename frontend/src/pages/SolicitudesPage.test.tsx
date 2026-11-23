import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { EVALUADORA, renderEn, solicitud } from '../test/utils';
import { SolicitudesPage } from './SolicitudesPage';

const api = vi.hoisted(() => ({ listar: vi.fn(), carga: vi.fn(), asignarMasivo: vi.fn() }));
const usuarios = vi.hoisted(() => ({ listar: vi.fn() }));
vi.mock('../api/solicitudes', () => ({ apiSolicitudes: api }));
vi.mock('../api/usuarios', () => ({ apiUsuarios: usuarios }));

beforeEach(() => {
  vi.clearAllMocks();
  api.listar.mockResolvedValue([solicitud(), solicitud({ id: 's2', candidatoNombre: 'María Ejemplo', estado: 'Finalizada' })]);
  api.carga.mockResolvedValue([{ ...EVALUADORA, activas: 0 }]);
  api.asignarMasivo.mockResolvedValue({ asignadas: [{ id: 's1', responsableId: EVALUADORA.id, responsableNombre: EVALUADORA.nombre }], errores: [] });
  usuarios.listar.mockResolvedValue([EVALUADORA]);
});

describe('SolicitudesPage', () => {
  it('lista las solicitudes, enlaza al detalle y filtra por estado', async () => {
    renderEn(<SolicitudesPage />, { ruta: '/solicitudes' });
    expect(await screen.findByText('2 solicitudes en esta página')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Pedro Ficticio' })).toHaveAttribute('href', '/solicitudes/s1');
    expect(screen.getAllByRole('link', { name: /^Ver Archivos de / })).toHaveLength(2);
    expect(screen.getByRole('link', { name: 'Ver Archivos de Pedro Ficticio' })).toHaveAttribute('href', '/archivos/s1');
    expect(screen.getByRole('link', { name: 'Ver Archivos de María Ejemplo' })).toHaveAttribute('href', '/archivos/s2');
    await userEvent.selectOptions(screen.getByLabelText('Filtrar por estado'), 'En proceso');
    await waitFor(() => expect(api.listar).toHaveBeenLastCalledWith(expect.objectContaining({ estado: 'En proceso' })));
  });

  it('filtra por familia y ofrece limpiar los filtros', async () => {
      renderEn(<SolicitudesPage />, { ruta: '/solicitudes' });

      expect(await screen.findByText('2 solicitudes en esta página')).toBeInTheDocument();
      expect(screen.queryByRole('button', { name: 'Limpiar Filtros' })).not.toBeInTheDocument();

      await userEvent.selectOptions(screen.getByLabelText('Filtrar por familia'), 'Operativo');

      expect(screen.getByRole('button', { name: 'Limpiar Filtros' })).toBeInTheDocument();
      await waitFor(() =>
        expect(api.listar).toHaveBeenLastCalledWith(expect.objectContaining({ familia: 'Operativo' })),
      );
    });

    it('muestra el mensaje de no coincidencias cuando hay filtros', async () => {
      api.listar.mockResolvedValue([]);
      renderEn(<SolicitudesPage />, { ruta: '/solicitudes?estado=En proceso' });

      expect(await screen.findByText('No hay solicitudes que coincidan con los filtros.')).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Limpiar Filtros' })).toBeInTheDocument();
    });

  it('muestra el estado vacío', async () => {
    api.listar.mockResolvedValue([]);
    renderEn(<SolicitudesPage />, { ruta: '/solicitudes' });
    expect(await screen.findByText('Aún no hay solicitudes.')).toBeInTheDocument();
  });

  it('muestra el error y reintenta', async () => {
    api.listar.mockRejectedValueOnce(new Error('No se pudo conectar')).mockResolvedValue([solicitud()]);
    renderEn(<SolicitudesPage />, { ruta: '/solicitudes' });
    expect(await screen.findByRole('alert')).toHaveTextContent('No se pudo conectar');
    await userEvent.click(screen.getByRole('button', { name: 'Reintentar' }));
    expect(await screen.findByText('Pedro Ficticio')).toBeInTheDocument();
  });

  it('asigna en bloque la selección a un evaluador', async () => {
    renderEn(<SolicitudesPage />, { ruta: '/solicitudes' });
    await userEvent.click(await screen.findByRole('checkbox', { name: 'Seleccionar Pedro Ficticio' }));
    await userEvent.click(screen.getByRole('button', { name: 'Asignar responsable' }));
    await userEvent.selectOptions(screen.getByLabelText(/Evaluador/), EVALUADORA.id);
    await userEvent.click(screen.getByRole('button', { name: 'Asignar 1' }));

    expect(api.asignarMasivo).toHaveBeenCalledWith(['s1'], { responsableId: EVALUADORA.id });
    expect(await screen.findByText('1 solicitud asignada')).toBeInTheDocument();
  });
});
