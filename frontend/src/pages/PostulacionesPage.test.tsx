import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { postulacion, renderEn } from '../test/utils';
import { PostulacionesPage } from './PostulacionesPage';

const api = vi.hoisted(() => ({ listar: vi.fn(), aceptar: vi.fn(), rechazar: vi.fn(), eliminar: vi.fn() }));
vi.mock('../api/postulaciones', () => ({ apiPostulaciones: api }));
const portal = vi.hoisted(() => ({ crearAcceso: vi.fn() }));
vi.mock('../api/portal', () => ({ apiPortal: portal }));
const usuarios = vi.hoisted(() => ({ listar: vi.fn() }));
vi.mock('../api/usuarios', () => ({ apiUsuarios: usuarios }));
const s1 = vi.hoisted(() => ({ catalogos: vi.fn() }));
vi.mock('../api/s1', () => ({ apiS1: s1 }));

beforeEach(() => {
  vi.clearAllMocks();
  api.listar.mockResolvedValue([postulacion()]);
  api.aceptar.mockResolvedValue(postulacion({ estado: 'Aceptada' }));
  api.rechazar.mockResolvedValue(postulacion({ estado: 'Rechazada' }));
  api.eliminar.mockResolvedValue(undefined);
  portal.crearAcceso.mockResolvedValue({ token: 'token-demo', expiraEn: '2026-11-27T00:00:00Z' });
  usuarios.listar.mockResolvedValue([{ id: 'e1', nombre: 'Elena Evaluadora', correo: 'e@demo.cl', rol: 'evaluador' }]);
  s1.catalogos.mockResolvedValue({
    plantas: [],
    familias: [],
    cargos: [{ id: 'c1', nombre: 'Operador de planta', familia: 'Operativo' }],
  });
});

describe('PostulacionesPage', () => {
  it('muestra el CV y el mensaje antes de revisar', async () => {
    api.listar.mockResolvedValue([postulacion({ cvUrl: 'https://example.com/cv.pdf', mensaje: 'Experiencia en planta' })]);
    renderEn(<PostulacionesPage />);
    expect(await screen.findByRole('link', { name: 'Ver CV' })).toHaveAttribute('href', 'https://example.com/cv.pdf');
    expect(screen.getByText('Experiencia en planta')).toBeInTheDocument();
  });

  it('filtra CVs por cargo y palabras clave acumulables', async () => {
    renderEn(<PostulacionesPage />, { ruta: '/postulaciones' });
    expect(await screen.findByText('Camila Rojas')).toBeInTheDocument();

    await userEvent.type(screen.getByLabelText('Cargo'), 'operario');
    await waitFor(() => expect(api.listar).toHaveBeenLastCalledWith(
      'Pendiente',
      expect.objectContaining({ cargo: 'operario', keywords: '', soloCoincidencias: 'true' }),
    ));

    await userEvent.type(screen.getByLabelText('Agregar palabra clave'), 'maquinaria{Enter}');
    await waitFor(() => expect(api.listar).toHaveBeenLastCalledWith(
      'Pendiente',
      expect.objectContaining({ cargo: 'operario', keywords: 'maquinaria', modo: 'todas' }),
    ));
    expect(screen.getByText('maquinaria')).toBeInTheDocument();
  });

  it('sugiere los cargos que existen en el sistema', async () => {
    renderEn(<PostulacionesPage />, { ruta: '/postulaciones' });

    const cargo = screen.getByLabelText('Cargo');
    expect(cargo).toHaveAttribute('list', 'cargos-postulaciones');
    await waitFor(() => expect(document.querySelector('#cargos-postulaciones option'))
      .toHaveAttribute('value', 'Operador de planta'));
  });

  it('filtra por la etiqueta de familia y permite quitarla', async () => {
    renderEn(<PostulacionesPage />, { ruta: '/postulaciones' });
    await screen.findByText('Camila Rojas');

    await userEvent.click(screen.getByRole('button', { name: 'Operativo' }));
    await waitFor(() => expect(api.listar).toHaveBeenLastCalledWith(
      'Pendiente',
      expect.objectContaining({ familia: 'Operativo' }),
    ));
    expect(screen.getByText('Familia: Operativo')).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Quitar familia Operativo' }));
    expect(screen.queryByText('Familia: Operativo')).not.toBeInTheDocument();
  });

  it('abre el detalle de la persona sin agregar otro botón a la fila', async () => {
    api.listar.mockResolvedValue([postulacion({ mensaje: 'Disponibilidad inmediata', candidatoId: 'c1' })]);
    renderEn(<PostulacionesPage />, { ruta: '/postulaciones' });

    await userEvent.click(await screen.findByRole('button', { name: 'Camila Rojas' }));

    const dialogo = screen.getByRole('dialog', { name: 'Camila Rojas' });
    expect(dialogo).toHaveTextContent('camila@correo.test');
    expect(dialogo).toHaveTextContent('Disponibilidad inmediata');
    expect(screen.getByRole('link', { name: 'Ver ficha' })).toHaveAttribute('href', '/candidatos/c1');
  });

  it('muestra el total cuando no hay más páginas', async () => {
    renderEn(<PostulacionesPage />, { ruta: '/postulaciones' });

    expect(await screen.findByText('1–1 de 1')).toBeInTheDocument();
  });

  it('muestra coincidencias y extracto del CV', async () => {
    api.listar.mockResolvedValue([postulacion({
      coincidencias: ['maquinaria', 'turnos'],
      extracto: 'Operé maquinaria de proceso en turnos rotativos.',
    })]);
    renderEn(<PostulacionesPage />, { ruta: '/postulaciones?keywords=maquinaria,turnos' });
    expect(await screen.findByText('Coincide: maquinaria')).toBeInTheDocument();
    expect(screen.getByText('Coincide: turnos')).toBeInTheDocument();
    expect(screen.getByText(/Operé maquinaria/)).toBeInTheDocument();
  });

  it('marca los CVs sin texto para revisión manual', async () => {
    api.listar.mockResolvedValue([postulacion({ sinTexto: true, cvUrl: 'https://example.com/cv.pdf' })]);
    renderEn(<PostulacionesPage />, { ruta: '/postulaciones' });
    expect(await screen.findByText('CV sin texto: revisar manual')).toBeInTheDocument();
  });

  it('rechaza con un modal que exige motivo', async () => {
    renderEn(<PostulacionesPage />, { ruta: '/postulaciones' });
    await screen.findByText('Camila Rojas');
    await userEvent.click(screen.getByRole('button', { name: 'Rechazar' }));

    expect(screen.getByRole('dialog', { name: /Rechazar a Camila Rojas/ })).toBeInTheDocument();
    const confirmar = screen.getByRole('button', { name: 'Rechazar postulación' });
    expect(confirmar).toBeDisabled();

    await userEvent.type(screen.getByLabelText(/Motivo del rechazo/), 'No cumple el perfil');
    await userEvent.click(confirmar);
    await waitFor(() => expect(api.rechazar).toHaveBeenCalledWith('p1', 'No cumple el perfil'));
  });

  it('muestra el enlace del candidato y permite copiarlo', async () => {
    api.aceptar.mockResolvedValue(postulacion({
      estado: 'Aceptada',
      solicitudId: 's1',
      enlaceCandidato: 'https://demo.test/mi-postulacion/token',
    }));
    renderEn(<PostulacionesPage />, { ruta: '/postulaciones' });
    await screen.findByText('Camila Rojas');
    await userEvent.click(screen.getByRole('button', { name: 'Aceptar' }));
    await userEvent.selectOptions(screen.getByLabelText(/Evaluador/), 'e1');
    await userEvent.click(screen.getByRole('button', { name: 'Aceptar y asignar' }));

    expect(await screen.findByRole('link', { name: /mi-postulacion\/token/ })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Copiar enlace del candidato' })).toBeInTheDocument();
  });

  it('pagina de 50 en 50 y vuelve al revisar la última fila', async () => {
    const primera = Array.from({ length: 50 }, (_, i) => postulacion({ id: `p${i}`, nombre: `Persona ${i}` }));
    api.listar.mockImplementation((_estado, { offset }) => Promise.resolve(offset === 50 ? [postulacion()] : primera));
    renderEn(<PostulacionesPage />, { ruta: '/postulaciones' });
    expect(await screen.findByText('Mostrando 50 postulaciones pendientes')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Siguiente' }));
    expect(await screen.findByText('Camila Rojas')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Aceptar' }));
    await userEvent.selectOptions(screen.getByLabelText(/Evaluador/), 'e1');
    await userEvent.click(screen.getByRole('button', { name: 'Aceptar y asignar' }));
    expect(api.aceptar).toHaveBeenCalledWith('p1', 'e1');
    expect(await screen.findByText('Postulación aceptada')).toBeInTheDocument();
    expect(screen.getByText(/preparando en SharePoint/)).toBeInTheDocument();
    expect(await screen.findByText('Persona 0')).toBeInTheDocument();
  });

  it('abre la solicitud creada al aceptar una postulación', async () => {
    api.aceptar.mockResolvedValue(postulacion({ estado: 'Aceptada', solicitudId: 's1' }));
    renderEn(<PostulacionesPage />, { ruta: '/postulaciones' });
    await userEvent.click(await screen.findByRole('button', { name: 'Aceptar' }));
    await userEvent.selectOptions(screen.getByLabelText(/Evaluador/), 'e1');
    await userEvent.click(screen.getByRole('button', { name: 'Aceptar y asignar' }));
    expect(await screen.findByRole('link', { name: 'Abrir solicitud de Camila Rojas' })).toHaveAttribute('href', '/solicitudes/s1');
  });

  it('señala un posible duplicado y advierte antes de aceptarlo', async () => {
    api.listar.mockResolvedValue([postulacion({ posibleDuplicado: true })]);
    renderEn(<PostulacionesPage />, { ruta: '/postulaciones' });
    expect(await screen.findByText('Posible duplicado')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Aceptar' }));
    expect(screen.getByText(/Ya hay una postulación pendiente o una solicitud vigente/)).toBeInTheDocument();
  });

  it('muestra el acceso a la solicitud en una postulación aceptada', async () => {
    api.listar.mockResolvedValue([postulacion({ estado: 'Aceptada', solicitudId: 's1' })]);
    renderEn(<PostulacionesPage />, { ruta: '/postulaciones' });
    expect(await screen.findByRole('link', { name: 'Abrir solicitud' })).toHaveAttribute('href', '/solicitudes/s1');
  });

  it('no permite aceptar sin elegir evaluador', async () => {
    renderEn(<PostulacionesPage />, { ruta: '/postulaciones' });
    await userEvent.click(await screen.findByRole('button', { name: 'Aceptar' }));
    const confirmar = screen.getByRole('button', { name: 'Aceptar y asignar' });
    expect(confirmar).toBeDisabled();
    await userEvent.click(confirmar);
    expect(api.aceptar).not.toHaveBeenCalled();
  });

  it('muestra el estado vacío', async () => {
    api.listar.mockResolvedValue([]);
    renderEn(<PostulacionesPage />, { ruta: '/postulaciones' });
    expect(await screen.findByText('No hay postulaciones pendientes.')).toBeInTheDocument();
  });

  it('muestra la revisión a jefatura en solo lectura', async () => {
    renderEn(<PostulacionesPage />, { ruta: '/postulaciones', rol: 'jefatura' });
    expect(await screen.findByText('Camila Rojas')).toBeInTheDocument();
    expect(api.listar).toHaveBeenCalled();
    expect(screen.queryByRole('button', { name: 'Aceptar' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Rechazar' })).not.toBeInTheDocument();
    expect(usuarios.listar).not.toHaveBeenCalled();
  });

  it('elimina una postulación solo como admin y con confirmación', async () => {
    renderEn(<PostulacionesPage />, { ruta: '/postulaciones' });
    await userEvent.click(await screen.findByRole('button', { name: 'Eliminar' }));
    expect(screen.getByRole('dialog', { name: 'Eliminar a Camila Rojas' })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Eliminar postulación' }));
    await waitFor(() => expect(api.eliminar).toHaveBeenCalledWith(expect.any(String)));
  });

  it('no ofrece eliminar una postulación que ya generó solicitud', async () => {
    api.listar.mockResolvedValue([postulacion({ estado: 'Aceptada', solicitudId: 's1' })]);
    renderEn(<PostulacionesPage />, { ruta: '/postulaciones' });
    expect(await screen.findByRole('link', { name: 'Abrir solicitud' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Eliminar' })).not.toBeInTheDocument();
  });
});
