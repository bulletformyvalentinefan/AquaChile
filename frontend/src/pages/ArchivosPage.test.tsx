import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { renderEn, solicitud } from '../test/utils';
import { ArchivosPage } from './ArchivosPage';

const m365 = vi.hoisted(() => ({ archivos: vi.fn() }));
const solicitudes = vi.hoisted(() => ({ obtener: vi.fn() }));
vi.mock('../api/m365', () => ({ apiM365: m365 }));
vi.mock('../api/solicitudes', () => ({ apiSolicitudes: solicitudes }));

const carpeta = {
  id: 'f1',
  nombre: '2026',
  esCarpeta: true,
  tamano: null,
  url: 'https://sharepoint/2026',
  modificado: null,
  solicitud: null,
};

beforeEach(() => {
  vi.clearAllMocks();
  m365.archivos.mockResolvedValue([carpeta]);
  solicitudes.obtener.mockResolvedValue(solicitud());
});

describe('ArchivosPage', () => {
  it('navega las carpetas reales de SharePoint', async () => {
    renderEn(<ArchivosPage />, { ruta: '/archivos' });
    await userEvent.click(await screen.findByRole('button', { name: '2026' }));
    expect(m365.archivos).toHaveBeenLastCalledWith('2026');
  });

  it('abre la carpeta vinculada de una solicitud', async () => {
    solicitudes.obtener.mockResolvedValue(solicitud({
      sharepointFolderPath: '2026/11/Pedro Ficticio - Operador',
    }));
    renderEn(<ArchivosPage />, { ruta: '/archivos/s1', patron: '/archivos/:solicitudId' });
    expect(await screen.findByText('2026')).toBeInTheDocument();
    await waitFor(() => expect(m365.archivos).toHaveBeenCalledWith('2026/11/Pedro Ficticio - Operador'));
  });

  it('no muestra la carpeta como vacía cuando falla la carga', async () => {
    m365.archivos.mockRejectedValueOnce(new Error('No se pudo conectar con Microsoft 365.'));
    renderEn(<ArchivosPage />, { ruta: '/archivos' });
    expect(await screen.findByRole('alert')).toHaveTextContent('No se pudo conectar con Microsoft 365.');
    expect(screen.queryByText('Carpeta vacía.')).not.toBeInTheDocument();
  });

  it('muestra los archivos de la carpeta', async () => {
    m365.archivos.mockResolvedValue([{
      ...carpeta,
      id: 'f2',
      nombre: 'Informe.pdf',
      esCarpeta: false,
      url: 'https://sharepoint/informe.pdf',
    }]);
    renderEn(<ArchivosPage />, { ruta: '/archivos' });
    expect(await screen.findByRole('link', { name: 'Informe.pdf' })).toHaveAttribute('href', 'https://sharepoint/informe.pdf');
  });
});
