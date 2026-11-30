import { fireEvent, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { renderEn } from '../test/utils';
import { MiPostulacionPage } from './MiPostulacionPage';

const api = vi.hoisted(() => ({ miPostulacion: vi.fn(), pedirDerecho: vi.fn() }));
vi.mock('../api/portal', () => ({ apiPortal: api }));

const DATOS = {
  postulacion: {
    id: 'p1', nombre: 'Camila Rojas', cargo: 'Operador de planta', familia: 'Operativo',
    estado: 'Pendiente', motivoRechazo: null, requisicionTitulo: 'Operador - Calbuco',
    creadoEn: '2026-11-01T00:00:00Z',
  },
  derechos: [{ id: 'd1', tipo: 'acceso', detalle: 'Mis datos', estado: 'pendiente', creadoEn: '2026-11-02T00:00:00Z' }],
};

describe('MiPostulacionPage', () => {
  it('muestra el estado y registra una solicitud de derechos', async () => {
    api.miPostulacion.mockResolvedValue(DATOS);
    api.pedirDerecho.mockResolvedValue({});
    renderEn(<MiPostulacionPage />, { ruta: '/mi-postulacion/token-1', patron: '/mi-postulacion/:token' });

    expect(await screen.findByRole('heading', { name: 'Camila Rojas' })).toBeInTheDocument();
    expect(screen.getByText('Tu postulación está en revisión.')).toBeInTheDocument();
    expect(screen.getByText('acceso · pendiente')).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('Tipo de solicitud'), { target: { value: 'supresion' } });
    fireEvent.change(screen.getByLabelText('Detalle'), { target: { value: 'Borrar mis datos' } });
    fireEvent.click(screen.getByRole('button', { name: 'Enviar solicitud' }));

    await waitFor(() => expect(api.pedirDerecho).toHaveBeenCalledWith('token-1', 'supresion', 'Borrar mis datos'));
    expect(await screen.findByText('Solicitud registrada. El equipo la revisará.')).toBeInTheDocument();
  });

  it('explica el rechazo y muestra los errores del formulario', async () => {
    api.miPostulacion.mockResolvedValue({
      ...DATOS,
      postulacion: { ...DATOS.postulacion, estado: 'Rechazada', motivoRechazo: 'No cumple requisitos' },
      derechos: [],
    });
    api.pedirDerecho.mockRejectedValue(new Error('No se pudo registrar'));
    renderEn(<MiPostulacionPage />, { ruta: '/mi-postulacion/token-1', patron: '/mi-postulacion/:token' });

    expect(await screen.findByText(/No cumple requisitos/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Enviar solicitud' }));
    expect(await screen.findByText('No se pudo registrar')).toBeInTheDocument();
  });

  it('avisa cuando el enlace expiró', async () => {
    api.miPostulacion.mockRejectedValue(new Error('404'));
    renderEn(<MiPostulacionPage />, { ruta: '/mi-postulacion/token-1', patron: '/mi-postulacion/:token' });
    expect(await screen.findByText('El enlace no es válido o expiró.')).toBeInTheDocument();
  });
});
