import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { renderEn, solicitud } from '../test/utils';
import { ArchivosPage } from './ArchivosPage';

const solicitudes = vi.hoisted(() => ({ listar: vi.fn(), obtener: vi.fn() }));
const documentos = vi.hoisted(() => ({ listar: vi.fn(), subir: vi.fn(), descargar: vi.fn() }));
const m365 = vi.hoisted(() => ({ items: vi.fn() }));
vi.mock('../api/solicitudes', () => ({ apiSolicitudes: solicitudes }));
vi.mock('../api/documentos', () => ({ apiDocumentos: documentos }));
vi.mock('../api/m365', () => ({ apiM365: m365 }));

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
  m365.items.mockResolvedValue([]);
});

describe('ArchivosPage', () => {
  it('abre directamente la carpeta del postulante desde /archivos/:solicitudId', async () => {
    renderEn(<ArchivosPage />, { ruta: '/archivos/s1', patron: '/archivos/:solicitudId' });

    expect(await screen.findByText('Octubre 2026')).toBeInTheDocument();
    await waitFor(() => expect(documentos.listar).toHaveBeenCalledWith('s1'));
  });

  it('carga la solicitud por id aunque no esté en el listado', async () => {
    solicitudes.listar.mockResolvedValue([]);
    renderEn(<ArchivosPage />, { ruta: '/archivos/s1', patron: '/archivos/:solicitudId' });

    expect(await screen.findByText('Octubre 2026')).toBeInTheDocument();
    expect(solicitudes.obtener).toHaveBeenCalledWith('s1');
  });

  it('filtra postulantes cuando el mes tiene muchos', async () => {
    const muchas = Array.from({ length: 6 }, (_, i) =>
      solicitud({
        id: `s${i + 1}`,
        candidatoNombre: i === 0 ? 'Camila Rojas' : `Postulante ${i + 1}`,
        responsableNombre: 'Elena Evaluadora',
        fechaSolicitud: '2026-10-01',
      }),
    );
    solicitudes.listar.mockResolvedValue(muchas);
    solicitudes.obtener.mockResolvedValue(muchas[0]);
    renderEn(<ArchivosPage />, { ruta: '/archivos/s1', patron: '/archivos/:solicitudId' });

    await userEvent.type(await screen.findByLabelText('Buscar postulante'), 'camila');

    expect(screen.getByRole('button', { name: /Camila Rojas/ })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Postulante 2/ })).not.toBeInTheDocument();
    expect(screen.getByText('1 de 6')).toBeInTheDocument();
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

  it('abre la biblioteca real de SharePoint desde el navegador de archivos', async () => {
    renderEn(<ArchivosPage />, { ruta: '/archivos' });

    await userEvent.click(await screen.findByRole('button', { name: /SharePoint/ }));

    expect(await screen.findByText('Biblioteca de SharePoint')).toBeInTheDocument();
    await waitFor(() => expect(m365.items).toHaveBeenCalledWith(''));
  });
});
