import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { DatosHerramienta } from './DatosHerramienta';

function ver(nombre: string, resultado: Record<string, unknown>) {
  return render(<DatosHerramienta resultados={[{ nombre, resultado }]} />);
}

describe('DatosHerramienta', () => {
  it('ver_ficha muestra candidato, solicitudes, evaluaciones, documentos y próxima acción', () => {
    ver('ver_ficha', {
      candidato: {
        id: 'c1',
        nombre: 'Lucas Pérez',
        correo: 'lucas@demo.cl',
        telefono: '+56 9 1111 1111',
        cargo: 'Técnico de mantención',
        familia: 'Operativo',
      },
      solicitudes: [
        {
          id: 's1',
          cargo: 'Técnico de mantención',
          estado: 'Pendiente',
          etapaPlanner: 'Evaluación Recibida',
          responsable: 'Ana Morales',
          fechaEntrevista: '2026-11-20',
          horaEntrevista: '10:30',
        },
      ],
      evaluaciones: [
        {
          id: 'e1',
          fecha: '2026-11-18',
          resultado: 'Recomendado',
          estado: 'Completada',
          observaciones: 'Buen desempeño técnico',
        },
      ],
      documentos: [{ tipo: 'cv', nombre: 'cv-lucas.pdf', url: 'https://sharepoint.test/cv' }],
      proximaAccion: 'Agendar entrevista',
    });

    expect(screen.getByText('Ficha del candidato')).toBeInTheDocument();
    expect(screen.getByText('Lucas Pérez')).toBeInTheDocument();
    expect(screen.getByText('Técnico de mantención · Operativo')).toBeInTheDocument();
    expect(screen.getByText(/Agendar entrevista/)).toBeInTheDocument();
    expect(screen.getByText('Pendiente')).toBeInTheDocument();
    expect(screen.getByText('Recomendado')).toBeInTheDocument();
    expect(screen.getByText('Completada')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'cv-lucas.pdf' })).toHaveAttribute(
      'href',
      'https://sharepoint.test/cv',
    );
  });

  it('listar_solicitudes muestra la tabla compacta sin datos de contacto', () => {
    ver('listar_solicitudes', {
      total: 1,
      solicitudes: [
        {
          id: 's1',
          candidatoNombre: 'Lucas Pérez',
          cargo: 'Técnico de mantención',
          familia: 'Técnico B C',
          estado: 'Pendiente',
          etapaPlanner: 'Evaluación Recibida',
          responsable: 'Ana Morales',
          fechaEntrevista: '2026-11-20',
          horaEntrevista: '10:30',
          correo: 'lucas@demo.cl',
          telefono: '+56 9 1111 1111',
        },
      ],
    });

    expect(screen.getByText('1 solicitud')).toBeInTheDocument();
    expect(screen.getByText('Lucas Pérez')).toBeInTheDocument();
    expect(screen.getByText('Técnico de mantención')).toBeInTheDocument();
    expect(screen.getByText('Pendiente')).toBeInTheDocument();
    expect(screen.getByText('Evaluación Recibida')).toBeInTheDocument();
    expect(screen.getByText('Ana Morales')).toBeInTheDocument();
    expect(screen.getByText(/10:30/)).toBeInTheDocument();
    expect(screen.queryByText('lucas@demo.cl')).not.toBeInTheDocument();
    expect(screen.queryByText('+56 9 1111 1111')).not.toBeInTheDocument();
  });

  it('listar_postulaciones muestra el contador y la tabla', () => {
    ver('listar_postulaciones', {
      total: 1,
      postulaciones: [
        {
          id: 'p1',
          nombre: 'Camila Rojas',
          correo: 'camila@demo.cl',
          cargo: 'Operador/a de planta',
          estado: 'Aceptada',
          creadoEn: '2026-10-20T12:00:00Z',
        },
      ],
    });

    expect(screen.getByText('1 postulación')).toBeInTheDocument();
    expect(screen.getByText('Camila Rojas')).toBeInTheDocument();
    expect(screen.getByText('Operador/a de planta')).toBeInTheDocument();
    expect(screen.getByText('Aceptada')).toBeInTheDocument();
  });

  it('buscar_postulacion muestra postulaciones pendientes aunque no tengan ficha', () => {
    ver('buscar_postulacion', {
      total: 1,
      postulaciones: [
        {
          id: 'p1',
          nombre: 'Andrés Carrasco Sáez',
          correo: 'andres@demo.cl',
          cargo: 'Técnico en acuicultura',
          estado: 'Pendiente',
          creadoEn: '2026-05-05T00:00:00Z',
          solicitudId: null,
          sinTexto: true,
        },
      ],
    });

    expect(screen.getByText('Postulaciones')).toBeInTheDocument();
    expect(screen.getByText('Andrés Carrasco Sáez')).toBeInTheDocument();
    expect(screen.getByText('Técnico en acuicultura')).toBeInTheDocument();
    expect(screen.getByText('Pendiente')).toBeInTheDocument();
  });

  it('listar_postulaciones vacío no rompe y muestra su mensaje', () => {
    ver('listar_postulaciones', { total: 0, postulaciones: [] });
    expect(screen.getByText('0 postulaciones')).toBeInTheDocument();
    expect(screen.getByText('Sin postulaciones.')).toBeInTheDocument();
  });

  it('ver_carpeta muestra ruta, enlace, archivos y documentos', () => {
    ver('ver_carpeta', {
      ruta: '2026/11/Operativo/Lucas Pérez',
      url: 'https://sharepoint.test/carpeta',
      archivos: [{ nombre: 'cv.pdf', esCarpeta: false, url: 'https://sharepoint.test/cv', tamano: 2048 }],
      documentos: [{ tipo: 'informe', nombre: 'informe.pdf', url: null }],
    });

    expect(screen.getByText('2026/11/Operativo/Lucas Pérez')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Abrir' })).toHaveAttribute(
      'href',
      'https://sharepoint.test/carpeta',
    );
    expect(screen.getByRole('link', { name: 'cv.pdf' })).toBeInTheDocument();
    expect(screen.getByText('2 KB')).toBeInTheDocument();
    expect(screen.getByText('informe.pdf')).toBeInTheDocument();
  });

  it('buscar_persona lista coincidencias con cargo y estado', () => {
    ver('buscar_persona', {
      total: 1,
      resultados: [
        {
          candidatoId: 'c1',
          nombre: 'Lucas Pérez',
          correo: 'lucas@demo.cl',
          cargo: 'Técnico de mantención',
          estado: 'En proceso',
          etapaPlanner: 'Entrevista Agendada',
        },
      ],
    });

    expect(screen.getByText('1 coincidencia')).toBeInTheDocument();
    expect(screen.getByText('Lucas Pérez')).toBeInTheDocument();
    expect(screen.getByText('Técnico de mantención · lucas@demo.cl')).toBeInTheDocument();
    expect(screen.getByText('En proceso')).toBeInTheDocument();
  });

  it('buscar_persona sin coincidencias muestra su mensaje', () => {
    ver('buscar_persona', { total: 0, resultados: [] });
    expect(screen.getByText('Sin coincidencias.')).toBeInTheDocument();
  });

  it('ver_correos muestra destinatario y estado de entrega', () => {
    ver('ver_correos', {
      mensajes: [
        {
          destinatario: 'lucas@demo.cl',
          plantilla: 'entrevista_agendada',
          estado: 'enviado',
          entregaEstado: 'Entregado',
          ultimoError: null,
          creadoEn: '2026-11-20T10:00:00Z',
        },
      ],
    });

    expect(screen.getByText('lucas@demo.cl')).toBeInTheDocument();
    expect(screen.getByText('Entregado')).toBeInTheDocument();
    expect(screen.getByText(/Entrevista agendada/)).toBeInTheDocument();
  });

  it('ver_planner muestra etapas y tareas', () => {
    ver('ver_planner', {
      buckets: [
        { id: 'b1', nombre: 'Evaluación Recibida' },
        { id: 'b2', nombre: 'Entrevista Agendada' },
      ],
      tareas: [
        {
          id: 't1',
          titulo: 'Lucas Pérez',
          bucketNombre: 'Evaluación Recibida',
          candidatoNombre: 'Lucas Pérez',
          cargo: 'Técnico de mantención',
          estado: 'Pendiente',
        },
      ],
    });

    expect(screen.getAllByText('Evaluación Recibida').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Lucas Pérez').length).toBeGreaterThan(0);
    expect(screen.getByText('Pendiente')).toBeInTheDocument();
  });

  it('ver_estadisticas muestra tarjetas de indicadores', () => {
    ver('ver_estadisticas', {
      panel: {
        alcance: 'global',
        indicadores: { totalCandidatos: 12, pendientes: 3, sinResponsable: 1 },
      },
    });

    expect(screen.getByText('Alcance: global')).toBeInTheDocument();
    expect(screen.getByText('Candidatos')).toBeInTheDocument();
    expect(screen.getByText('12')).toBeInTheDocument();
    expect(screen.getByText('Sin responsable')).toBeInTheDocument();
  });

  it('cae en un detalle con JSON para herramientas desconocidas', () => {
    ver('herramienta_nueva', { foo: 'bar' });

    expect(screen.getByText('herramienta_nueva')).toBeInTheDocument();
    expect(screen.getByText('Ver datos técnicos')).toBeInTheDocument();
    expect(screen.getByText(/"foo": "bar"/)).toBeInTheDocument();
  });

  it('tolera resultados vacíos o con tipos inesperados', () => {
    const { rerender } = ver('ver_ficha', {});
    expect(screen.getByText('Sin datos disponibles.')).toBeInTheDocument();

    rerender(
      <DatosHerramienta
        resultados={[
          {
            nombre: 'ver_ficha',
            resultado: {
              candidato: null,
              solicitudes: 'no-es-array',
              evaluaciones: 42,
              documentos: {},
            },
          },
        ]}
      />,
    );
    expect(screen.getByText('Sin datos disponibles.')).toBeInTheDocument();
  });

  it('no renderiza nada sin resultados', () => {
    const { container } = render(<DatosHerramienta resultados={[]} />);
    expect(container).toBeEmptyDOMElement();
  });
});
