import { describe, expect, it } from 'vitest';
import { actualizarCandidatoSchema, crearCandidatoSchema, filtrosCandidatosSchema } from './candidatos.model.js';

const valido = {
  nombre: '  Pedro Ficticio ',
  correo: ' PEDRO@Correo.TEST ',
  telefono: '+56 9 1111 1111',
  cargo: ' Operador de planta ',
  familia: 'Operativo',
};

describe('crearCandidatoSchema', () => {
  it('limpia espacios y normaliza el correo', () => {
    const d = crearCandidatoSchema.parse(valido);
    expect(d).toEqual({
      nombre: 'Pedro Ficticio',
      correo: 'pedro@correo.test',
      telefono: '+56 9 1111 1111',
      cargo: 'Operador de planta',
      familia: 'Operativo',
    });
  });

  it('exige un nombre de al menos 3 caracteres', () => {
    expect(crearCandidatoSchema.safeParse({ ...valido, nombre: ' Pe ' }).success).toBe(false);
  });

  it('valida el formato del correo', () => {
    expect(crearCandidatoSchema.safeParse({ ...valido, correo: 'no-es-correo' }).success).toBe(false);
  });

  it('valida el teléfono chileno con espacios', () => {
    expect(crearCandidatoSchema.safeParse({ ...valido, telefono: '+56911111111' }).success).toBe(false);
    expect(crearCandidatoSchema.safeParse({ ...valido, telefono: '+56 9 1111-1111' }).success).toBe(false);
  });

  it('exige cargo y una familia del catálogo', () => {
    expect(crearCandidatoSchema.safeParse({ ...valido, cargo: ' ' }).success).toBe(false);
    expect(crearCandidatoSchema.safeParse({ ...valido, familia: 'Inventada' }).success).toBe(false);
  });

  it('devuelve todos los campos faltantes', () => {
    const r = crearCandidatoSchema.safeParse({});
    expect(r.success).toBe(false);
    if (!r.success) {
      expect(r.error.issues.map((i) => i.path.join('.'))).toEqual(['nombre', 'correo', 'telefono', 'cargo', 'familia']);
    }
  });
});

describe('actualizarCandidatoSchema', () => {
  it('permite cambios parciales', () => {
    expect(actualizarCandidatoSchema.parse({ telefono: '+56 9 2222 2222' })).toEqual({ telefono: '+56 9 2222 2222' });
  });

  it('rechaza un cuerpo sin cambios', () => {
    expect(actualizarCandidatoSchema.safeParse({}).success).toBe(false);
  });
});

describe('filtrosCandidatosSchema', () => {
  it('limpia la búsqueda', () => {
    expect(filtrosCandidatosSchema.parse({ q: '  pedro  ' })).toEqual({ q: 'pedro' });
  });

  it('limita el largo de la búsqueda', () => {
    expect(filtrosCandidatosSchema.safeParse({ q: 'x'.repeat(121) }).success).toBe(false);
  });
});
