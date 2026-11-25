import { describe, expect, it } from 'vitest';
import { resultadoParaModelo } from './asistente.service.js';

const uuid = '30000000-0000-4000-8000-000000000080';

function jsonDe(texto: string): Record<string, unknown> {
  const inicio = texto.indexOf('{');
  return JSON.parse(texto.slice(inicio)) as Record<string, unknown>;
}

describe('resultadoParaModelo', () => {
  it('enmascara PII y conserva los UUID operativos', () => {
    const texto = resultadoParaModelo('ver_ficha', {
      candidato: {
        id: uuid,
        correo: 'ana@postulante.test',
        telefono: '+56 9 4080 7080',
        rut: '12.345.678-9',
      },
    });
    expect(texto).toContain(uuid);
    expect(texto).not.toContain('ana@postulante.test');
    expect(texto).not.toContain('4080 7080');
    expect(texto).not.toContain('12.345.678');
    expect(texto).toContain('[DATO_PROTEGIDO]');
  });

  it('serializa las fechas Date de PostgreSQL en vez de dejarlas vacías', () => {
    const texto = resultadoParaModelo('ver_ficha', {
      solicitud: { creadoEn: new Date('2026-06-06T00:00:00.000Z') },
    });
    const datos = jsonDe(texto);
    expect((datos.solicitud as Record<string, unknown>).creadoEn).toBe('2026-06-06T00:00:00.000Z');
  });

  it('compacta listar_postulaciones y mantiene la fecha de recepción', () => {
    const texto = resultadoParaModelo('listar_postulaciones', {
      total: 1,
      postulaciones: [{
        id: uuid,
        nombre: 'Ana',
        cargo: 'Operaria',
        estado: 'Pendiente',
        creadoEn: new Date('2026-06-06T00:00:00.000Z'),
        correo: 'ana@postulante.test',
        telefono: '+56 9 4080 7080',
        cvUrl: 'https://sharepoint.test/cv.pdf',
        mensaje: 'Mensaje largo del postulante',
      }],
    });
    const datos = jsonDe(texto);
    const [postulacion] = datos.postulaciones as Record<string, unknown>[];
    expect(postulacion.creadoEn).toBe('2026-06-06T00:00:00.000Z');
    expect(postulacion.fechaRecepcion).toBe('2026-06-05');
    expect(postulacion.correo).toBeUndefined();
    expect(postulacion.telefono).toBeUndefined();
    expect(postulacion.cvUrl).toBeUndefined();
    expect(postulacion.mensaje).toBeUndefined();
  });

  it('recorta listas largas sin romper el JSON', () => {
    const solicitudes = Array.from({ length: 50 }, (_, i) => ({
      id: uuid,
      candidatoNombre: `Persona ${i}`,
      cargo: 'Operaria',
      estado: 'Pendiente',
      etapaPlanner: 'Evaluación Recibida',
      responsable: 'Evaluador de prueba con nombre largo',
      fechaEntrevista: '2026-12-01',
      horaEntrevista: '10:00',
    }));
    const texto = resultadoParaModelo('listar_solicitudes', { total: 50, solicitudes });
    const datos = jsonDe(texto);
    expect(datos.truncado).toBe(true);
    expect((datos.solicitudes as unknown[]).length).toBeLessThan(50);
    expect((datos.solicitudes as unknown[]).length).toBeGreaterThan(0);
  });
});
