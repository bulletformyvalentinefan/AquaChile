import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ErrorApi } from '../api/cliente';
import { AsistenteProvider, useAsistenteContexto } from '../components/asistente/AsistenteContexto';
import { SesionProvider } from '../context/SesionContext';
import { CANDIDATO, renderEn, usuarioCon } from '../test/utils';
import { CandidatoFormPage } from './CandidatoFormPage';

const api = vi.hoisted(() => ({ obtener: vi.fn(), crear: vi.fn(), actualizar: vi.fn() }));
vi.mock('../api/candidatos', () => ({ apiCandidatos: api }));

beforeEach(() => {
  vi.clearAllMocks();
  api.obtener.mockResolvedValue(CANDIDATO);
  api.crear.mockResolvedValue(CANDIDATO);
  api.actualizar.mockResolvedValue(CANDIDATO);
});

async function completar() {
  const u = userEvent.setup();
  const campos = [/Nombre/, /Correo/, /Teléfono/, /Cargo al que postula/];
  for (const [i, valor] of ['María Ejemplo', 'maria@correo.test', '+56 9 2222 2222', 'Ingeniera de procesos'].entries()) await u.type(screen.getByLabelText(campos[i]), valor);
  await u.selectOptions(screen.getByLabelText(/Familia de cargo/), 'Profesional B C');
  return u;
}

describe('CandidatoFormPage', () => {
  it('muestra el error del teléfono escrito y permite corregirlo sin espacios', async () => {
    renderEn(<CandidatoFormPage />, { ruta: '/candidatos/nuevo' });
    const u = await completar();
    const telefono = screen.getByLabelText(/Teléfono/);
    await u.clear(telefono);
    await u.type(telefono, '+5690000000');
    await u.click(screen.getByRole('button', { name: 'Guardar candidato' }));
    expect(screen.getByText(/Ingresa un celular chileno válido/)).toBeInTheDocument();
    expect(telefono).toHaveAttribute('aria-invalid', 'true');
    expect(api.crear).not.toHaveBeenCalled();
    await u.clear(telefono);
    await u.type(telefono, '+56900000000');
    await u.click(screen.getByRole('button', { name: 'Guardar candidato' }));
    await waitFor(() => expect(api.crear).toHaveBeenCalledWith(expect.objectContaining({ correo: 'maria@correo.test', telefono: '+56900000000', cargo: 'Ingeniera de procesos' })));
  });

  it('valida los campos al enviar vacío', async () => {
    renderEn(<CandidatoFormPage />, { ruta: '/candidatos/nuevo' });
    await userEvent.click(screen.getByRole('button', { name: 'Guardar candidato' }));
    expect(screen.getByText('Ingresa un correo válido')).toBeInTheDocument();
    expect(api.crear).not.toHaveBeenCalled();
  });

  it('edita un candidato existente', async () => {
    renderEn(<CandidatoFormPage />, { ruta: '/candidatos/c1', patron: '/candidatos/:id' });
    expect(await screen.findByDisplayValue('Pedro Ficticio')).toBeInTheDocument();
    const u = userEvent.setup();
    await u.clear(screen.getByLabelText(/Cargo al que postula/));
    await u.type(screen.getByLabelText(/Cargo al que postula/), 'Supervisor');
    await u.click(screen.getByRole('button', { name: 'Guardar candidato' }));
    await waitFor(() => expect(api.actualizar).toHaveBeenCalledWith('c1', expect.objectContaining({ cargo: 'Supervisor' })));
  });

  it('muestra el error del backend', async () => {
    api.crear.mockRejectedValue(new ErrorApi(409, 'Ya existe un candidato con ese correo', { correo: 'Ya existe un candidato con ese correo' }));
    renderEn(<CandidatoFormPage />, { ruta: '/candidatos/nuevo' });
    const u = await completar();
    await u.click(screen.getByRole('button', { name: 'Guardar candidato' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Ya existe un candidato');
  });

  it('no permite editar a jefatura', () => {
    renderEn(<CandidatoFormPage />, { ruta: '/candidatos/nuevo', rol: 'jefatura' });
    expect(screen.getByRole('alert')).toHaveTextContent('No tienes permisos');
  });

  it('comparte el candidato como contexto del asistente', async () => {
    function Probe() {
      const { contexto } = useAsistenteContexto();
      return <p data-testid="ctx">{contexto.candidatoId ?? 'sin-contexto'}</p>;
    }

    render(
      <MemoryRouter initialEntries={['/candidatos/c1']}>
        <SesionProvider usuario={usuarioCon('admin')}>
          <AsistenteProvider>
            <Routes>
              <Route
                path="/candidatos/:id"
                element={
                  <>
                    <CandidatoFormPage />
                    <Probe />
                  </>
                }
              />
            </Routes>
          </AsistenteProvider>
        </SesionProvider>
      </MemoryRouter>,
    );

    expect(await screen.findByDisplayValue('Pedro Ficticio')).toBeInTheDocument();
    await waitFor(() => expect(screen.getByTestId('ctx')).toHaveTextContent(CANDIDATO.id));
  });
});
