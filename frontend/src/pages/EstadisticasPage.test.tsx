import { screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { renderEn } from '../test/utils';
import { EstadisticasPage } from './EstadisticasPage';

const api = vi.hoisted(() => ({ obtener: vi.fn() }));
vi.mock('../api/estadisticas', () => ({ apiEstadisticas: api }));

const DATOS = {
  resumen: {
    totalSolicitudes: 10, pendientes: 4, enProceso: 3, finalizadas: 3, totalCandidatos: 8,
    totalDocumentos: 6, evaluacionesCompletadas: 4, evaluacionesRecomendadas: 3,
    diasPromedioCierre: 12, postulacionesPendientes: 2, postulacionesAceptadas: 5, postulacionesRechazadas: 1,
  },
  porMes: [{ mes: '2026-11', creadas: 4, finalizadas: 2 }, { mes: '2026-12', creadas: 1, finalizadas: 1 }],
  embudo: [{ etiqueta: 'Evaluación Recibida', total: 4 }],
  porFamilia: [{ etiqueta: 'Operativo', total: 6 }],
  porResponsable: [{ nombre: 'Elena Rojas', pendientes: 2, enProceso: 1, finalizadas: 1, total: 4 }],
  resultados: [{ etiqueta: 'Recomendado', total: 3 }, { etiqueta: 'No recomendado', total: 1 }],
  postulaciones: [{ etiqueta: 'Pendiente', total: 2 }, { etiqueta: 'Aceptada', total: 5 }],
  cargos: [{ cargo: 'Operador de planta', total: 6, recomendados: 3, diasPromedio: 14 }],
  documentos: [{ etiqueta: 'cv', total: 4 }, { etiqueta: 'informe', total: 2 }],
};

describe('EstadisticasPage', () => {
  it('muestra los indicadores, el embudo y la tabla de cargos', async () => {
    api.obtener.mockResolvedValue(DATOS);
    renderEn(<EstadisticasPage />);

    expect(await screen.findByRole('heading', { name: 'Estadísticas' })).toBeInTheDocument();
    expect(screen.getByText('Tasa de recomendación')).toBeInTheDocument();
    expect(screen.getByText('75%')).toBeInTheDocument();
    expect(screen.getByText('Operador de planta')).toBeInTheDocument();
    expect(screen.getByText('6 documentos en la biblioteca.')).toBeInTheDocument();
    expect(screen.getByText(/2026-11: 4 creadas, 2 finalizadas/)).toBeInTheDocument();
  });

  it('permite reintentar cuando falla', async () => {
    api.obtener.mockRejectedValueOnce(new Error('No se pudo conectar'));
    renderEn(<EstadisticasPage />);
    expect(await screen.findByText('No se pudo conectar')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Reintentar' })).toBeInTheDocument();
  });
});
