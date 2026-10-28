import { describe, expect, it } from 'vitest';
import { SOLICITUDES_EJEMPLO } from './datos-ejemplo';
import { calcularMetricas, diasEntre, esValida, filtrarSolicitudes, normalizar, siguienteEstado, SOLICITUD_VACIA, validarSolicitud } from './solicitudes';
import { archivo } from '../test/utils';
import type { SolicitudInput } from './types';

const valida: SolicitudInput = {
  ...SOLICITUD_VACIA,
  reclutador: 'Camila Muñoz',
  candidato: 'Ana Pérez',
  origen: 'Externo',
  familia: 'Operativo',
  cargo: 'Operaria',
  ubicacion: 'Planta Calbuco',
  ceco: '1234',
  cv: archivo('cv.pdf'),
  descriptor: archivo('descriptor.pdf'),
};

describe('validarSolicitud', () => {
  it('acepta una solicitud completa', () => {
    expect(validarSolicitud(valida)).toEqual({});
    expect(esValida(valida)).toBe(true);
  });

  it('marca todos los obligatorios cuando el formulario está vacío', () => {
    const e = validarSolicitud(SOLICITUD_VACIA);
    expect(Object.keys(e).sort()).toEqual(
      ['candidato', 'cargo', 'ceco', 'cv', 'descriptor', 'familia', 'origen', 'reclutador', 'ubicacion'].sort(),
    );
  });

  it('rechaza CECO no numérico y CV que no es PDF/Word', () => {
    const e = validarSolicitud({ ...valida, ceco: 'AB12', cv: archivo('foto.png') });
    expect(e.ceco).toMatch(/numérico/);
    expect(e.cv).toMatch(/PDF o Word/);
  });

  it('rechaza archivos de más de 5 MB o vacíos', () => {
    const e = validarSolicitud({ ...valida, cv: archivo('cv.pdf', 5 * 1024 * 1024 + 1), descriptor: archivo('d.docx', 0) });
    expect(e.cv).toMatch(/5 MB/);
    expect(e.descriptor).toMatch(/vacío/);
  });

  it('exige nombre de al menos 3 caracteres sin contar espacios', () => {
    expect(validarSolicitud({ ...valida, candidato: '  Al ' }).candidato).toBeDefined();
  });
});

describe('filtrarSolicitudes', () => {
  it('busca sin importar tildes ni mayúsculas', () => {
    const r = filtrarSolicitudes(SOLICITUDES_EJEMPLO, { texto: 'TOMAS', estado: '', familia: '' });
    expect(r.map((s) => s.candidato)).toEqual(['Tomás Alarcón']);
  });

  it('combina filtros de estado y familia', () => {
    const r = filtrarSolicitudes(SOLICITUDES_EJEMPLO, { texto: '', estado: 'Informe enviado', familia: 'Técnico B C' });
    expect(r).toHaveLength(1);
    expect(r[0].id).toBe('ej-3');
  });

  it('sin filtros devuelve todo', () => {
    expect(filtrarSolicitudes(SOLICITUDES_EJEMPLO, { texto: '', estado: '', familia: '' })).toHaveLength(SOLICITUDES_EJEMPLO.length);
  });
});

describe('flujo de estados', () => {
  it('avanza en orden y termina en Informe enviado', () => {
    expect(siguienteEstado('Evaluación recibida')).toBe('Entrevista agendada');
    expect(siguienteEstado('Entrevista realizada')).toBe('Informe enviado');
    expect(siguienteEstado('Informe enviado')).toBeNull();
  });
});

describe('calcularMetricas', () => {
  it('cuenta categorías, estados y timing promedio', () => {
    const m = calcularMetricas(SOLICITUDES_EJEMPLO);
    expect(m.total).toBe(7);
    expect(m.porEstado['Informe enviado']).toBe(3);
    expect(m.porCategoria).toEqual({ Recomendado: 1, 'Recomendado con observaciones': 1, 'No recomendado': 1 });
    // 2 + 3 + 2 días
    expect(m.timingPromedio).toBeCloseTo(7 / 3);
  });

  it('separa externos e internos por familia y omite familias vacías', () => {
    const m = calcularMetricas(SOLICITUDES_EJEMPLO);
    expect(m.porFamilia.find((f) => f.familia === 'Profesional B C')).toEqual({ familia: 'Profesional B C', externos: 0, internos: 1 });
    expect(m.porFamilia.some((f) => f.familia === 'Gerente')).toBe(false);
  });

  it('sin datos el timing es null', () => {
    expect(calcularMetricas([]).timingPromedio).toBeNull();
  });
});

describe('utilidades', () => {
  it('normalizar quita tildes y espacios', () => {
    expect(normalizar('  Belén ')).toBe('belen');
  });
  it('diasEntre nunca es negativo', () => {
    expect(diasEntre('2026-10-05T00:00:00Z', '2026-10-01')).toBe(0);
    expect(diasEntre('2026-10-01T23:00:00Z', '2026-10-03')).toBe(2);
  });
});
