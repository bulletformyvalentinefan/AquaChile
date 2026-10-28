import { render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { crearRepositorioLocal } from '../lib/repositorio';
import { SolicitudesProvider } from '../lib/SolicitudesContext';
import { archivo, renderConApp, storageEnMemoria } from '../test/utils';
import { BandejaPage } from './BandejaPage';
import { DetallePage } from './DetallePage';
import { MetricasPage } from './MetricasPage';
import { PlannerPage } from './PlannerPage';
import { SolicitudNuevaPage } from './SolicitudNuevaPage';

describe('SolicitudNuevaPage', () => {
  it('muestra errores si se envía vacío', async () => {
    renderConApp(<SolicitudNuevaPage />);
    await userEvent.click(screen.getByRole('button', { name: 'Enviar solicitud' }));
    expect(screen.getByRole('alert')).toHaveTextContent('Revisa los campos');
    expect(screen.getByLabelText(/Nombre del candidato/)).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByText('Selecciona un reclutador')).toBeInTheDocument();
  });

  it('el campo "¿Es referido?" solo aparece para externos', async () => {
    renderConApp(<SolicitudNuevaPage />);
    expect(screen.queryByLabelText(/Es referido/)).not.toBeInTheDocument();
    await userEvent.click(screen.getByLabelText('Externo'));
    expect(screen.getByLabelText(/Es referido/)).toBeInTheDocument();
  });

  it('crea la solicitud y navega al detalle', async () => {
    const storage = storageEnMemoria();
    renderConApp(<SolicitudNuevaPage />, { repositorio: crearRepositorioLocal(storage) });
    const u = userEvent.setup();

    await u.selectOptions(screen.getByLabelText(/Reclutador/), 'Carolina Hott');
    await u.type(screen.getByLabelText(/Nombre del candidato/), 'Ana Pérez');
    await u.click(screen.getByLabelText('Interno'));
    await u.selectOptions(screen.getByLabelText(/Familia de cargo/), 'Administrativo');
    await u.type(screen.getByLabelText(/Nombre del cargo/), 'Asistente');
    await u.selectOptions(screen.getByLabelText(/Ubicación/), 'Oficina central');
    await u.type(screen.getByLabelText(/CECO/), '1050');
    await u.upload(screen.getByLabelText(/CV/), new File(['x'], 'cv-ana.pdf', { type: 'application/pdf' }));
    await u.upload(screen.getByLabelText(/Descriptor/), new File(['x'], 'desc.pdf', { type: 'application/pdf' }));
    await u.click(screen.getByRole('button', { name: 'Enviar solicitud' }));

    expect(await screen.findByText('Detalle abierto')).toBeInTheDocument();
    const guardadas = JSON.parse(storage.getItem('aquachile.solicitudes')!);
    expect(guardadas[0]).toMatchObject({ candidato: 'Ana Pérez', cvNombre: 'cv-ana.pdf', estado: 'Evaluación recibida' });
  });
});

describe('BandejaPage', () => {
  it('lee la búsqueda desde la URL', async () => {
    renderConApp(<BandejaPage />, { ruta: '/bandeja?q=natales' });
    expect(await screen.findByText('Marcos Fonseca')).toBeInTheDocument();
    expect(screen.queryByText('Ignacia Rivas')).not.toBeInTheDocument();
  });

  it('filtra por estado y muestra vacío si nada coincide', async () => {
    renderConApp(<BandejaPage />, { ruta: '/bandeja' });
    await screen.findByText('Marcos Fonseca');
    await userEvent.selectOptions(screen.getByLabelText('Filtrar por estado'), 'Entrevista agendada');
    expect(screen.getAllByRole('row')).toHaveLength(2); // cabecera + 1
    await userEvent.type(screen.getByLabelText('Buscar'), 'zzz');
    expect(screen.getByText(/No hay solicitudes/)).toBeInTheDocument();
  });
});

describe('PlannerPage', () => {
  it('avanza una tarjeta a la siguiente columna', async () => {
    renderConApp(<PlannerPage />);
    await userEvent.click(await screen.findByRole('button', { name: 'Mover Catalina Ortiz a Entrevista agendada' }));
    const columna = screen.getByRole('region', { name: 'Entrevista agendada' });
    await waitFor(() => expect(within(columna).getByText('Catalina Ortiz')).toBeInTheDocument());
  });
});

describe('DetallePage', () => {
  it('agenda la entrevista y luego registra el informe con categoría', async () => {
    renderConApp(<DetallePage />, { ruta: '/x/ej-6', patron: '/x/:id' });
    const u = userEvent.setup();

    const agendar = await screen.findByRole('button', { name: 'Agendar entrevista' });
    expect(agendar).toBeDisabled();
    await u.type(screen.getByLabelText('Fecha de entrevista'), '2026-11-05');
    await u.click(agendar);

    await u.click(await screen.findByRole('button', { name: 'Marcar entrevista realizada' }));
    await u.selectOptions(await screen.findByLabelText('Categoría del evaluado'), 'Recomendado');
    await u.click(screen.getByRole('button', { name: 'Registrar envío de informe' }));

    expect(await screen.findByText(/Informe enviado el/)).toHaveTextContent('Recomendado');
  });

  it('avisa si la solicitud no existe', async () => {
    renderConApp(<DetallePage />, { ruta: '/x/nada', patron: '/x/:id' });
    expect(await screen.findByRole('alert')).toHaveTextContent('No existe la solicitud');
  });
});

describe('MetricasPage', () => {
  it('muestra los KPI calculados', async () => {
    renderConApp(<MetricasPage />);
    expect(await screen.findByText('2.3 días')).toBeInTheDocument();
    expect(screen.getByRole('img', { name: '3 evaluados' })).toBeInTheDocument();
  });
});

describe('Carpeta del candidato en el detalle', () => {
  it('crea la carpeta al adjuntar CV y descriptor', async () => {
    renderConApp(<DetallePage />, { ruta: '/x/ej-6', patron: '/x/:id' });
    const u = userEvent.setup();

    expect(await screen.findByText('Carpeta aún no creada')).toBeInTheDocument();
    expect(screen.getAllByText('Falta')).toHaveLength(4);
    const crear = screen.getByRole('button', { name: 'Crear carpeta' });
    expect(crear).toBeDisabled();

    await u.upload(screen.getByLabelText(/Adjuntar CV/), archivo('cv.pdf'));
    await u.upload(screen.getByLabelText(/Adjuntar Descriptor/), archivo('desc.docx'));
    await u.click(crear);

    expect(await screen.findByText('documentos/Camila Munoz/2026-10/Catalina Ortiz - Asistente de remuneraciones/')).toBeInTheDocument();
    expect(screen.queryByText('Falta')).not.toBeInTheDocument();
    expect(screen.getByText(/Informe psicolaboral.xlsx/)).toBeInTheDocument();
  });

  it('valida el archivo antes de permitir completar', async () => {
    renderConApp(<DetallePage />, { ruta: '/x/ej-6', patron: '/x/:id' });
    await userEvent.upload(await screen.findByLabelText(/Adjuntar CV/), archivo('foto.png'), { applyAccept: false });
    expect(screen.getByText('El CV debe ser PDF o Word')).toBeInTheDocument();
  });

  it('muestra los errores que llegaron al crear la solicitud', async () => {
    render(
      <MemoryRouter initialEntries={[{ pathname: '/x/ej-6', state: { erroresCarpeta: ['Pauta de entrevista (Word): sin conexión'] } }]}>
        <SolicitudesProvider repositorio={crearRepositorioLocal(storageEnMemoria())}>
          <Routes>
            <Route path="/x/:id" element={<DetallePage />} />
          </Routes>
        </SolicitudesProvider>
      </MemoryRouter>,
    );
    expect(await screen.findByText('La carpeta quedó incompleta.')).toBeInTheDocument();
    expect(screen.getByText('Pauta de entrevista (Word): sin conexión')).toBeInTheDocument();
  });
});
