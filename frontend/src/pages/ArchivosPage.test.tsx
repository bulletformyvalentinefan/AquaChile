import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { renderEn, solicitud } from '../test/utils';
import { ArchivosPage } from './ArchivosPage';

const solicitudes = vi.hoisted(() => ({ listar: vi.fn(), obtener: vi.fn() }));
const documentos = vi.hoisted(() => ({ listar: vi.fn(), subir: vi.fn(), descargar: vi.fn() }));
vi.mock('../api/solicitudes', () => ({ apiSolicitudes: solicitudes }));
vi.mock('../api/documentos', () => ({ apiDocumentos: documentos }));

const pedro = solicitud({
  id: 's1',
  candidatoNombre: 'Pedro Ficticio',
  responsableNombre: 'Elena Evaluadora',
  fechaSolicitud: '2026-10-01',
});

beforeEach(() => {
  vi.clearAllMocks();
  solicitudes.listar.mockResolvedValue([pedro]);
  solicitudes.obtener.mockResolvedValue(pedro);
  documentos.listar.mockResolvedValue([]);
});

describe('ArchivosPage', () => {
  it('abre directamente la carpeta del postulante desde /archivos/:solicitudId', async () => {
    renderEn(<ArchivosPage />, { ruta: '/archivos/s1', patron: '/archivos/:solicitudId' });

    expect(await screen.findByText('octubre 2026')).toBeInTheDocument();
    await waitFor(() => expect(documentos.listar).toHaveBeenCalledWith('s1'));
  });

  it('carga la solicitud por id aunque no esté en el listado', async () => {
    solicitudes.listar.mockResolvedValue([]);
    renderEn(<ArchivosPage />, { ruta: '/archivos/s1', patron: '/archivos/:solicitudId' });

    expect(await screen.findByText('octubre 2026')).toBeInTheDocument();
    expect(solicitudes.obtener).toHaveBeenCalledWith('s1');
  });

  it('sube un archivo desde el diálogo de carga', async () => {
    documentos.subir.mockResolvedValue({});
    renderEn(<ArchivosPage />, { ruta: '/archivos/s1', patron: '/archivos/:solicitudId' });

    await userEvent.click(await screen.findByRole('button', { name: 'Subir Archivo' }));
    const dialogo = screen.getByRole('dialog', { name: 'Subir Archivo' });
    const archivo = new File(['contenido'], 'cv.pdf', { type: 'application/pdf' });
    fireEvent.change(dialogo.querySelector('input[type="file"]')!, { target: { files: [archivo] } });
    await userEvent.click(within(dialogo).getByRole('button', { name: 'Subir Archivo' }));

    await waitFor(() => expect(documentos.subir).toHaveBeenCalledWith('s1', 'cv', archivo));
  });
});
