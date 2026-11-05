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
