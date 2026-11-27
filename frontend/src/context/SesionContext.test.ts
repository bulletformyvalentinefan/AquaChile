import { describe, expect, it } from 'vitest';
import { ROLES } from '../lib/catalogos';
import { puede } from './SesionContext';

describe('permisos de acceso al asistente', () => {
  it('todos los roles internos pueden abrir Salmi', () => {
    for (const rol of ROLES) {
      expect(puede(rol, 'verAsistente'), rol).toBe(true);
    }
  });

  it('jefatura puede consultar solicitudes en lectura', () => {
    expect(puede('jefatura', 'verSolicitudes')).toBe(true);
  });

  it('mantiene las escrituras fuera de jefatura', () => {
    expect(puede('jefatura', 'cambiarEstado')).toBe(false);
    expect(puede('jefatura', 'editarSolicitud')).toBe(false);
    expect(puede('jefatura', 'editarEvaluacion')).toBe(false);
  });

  it('deja los perfiles solo en admin y jefatura', () => {
    expect(puede('admin', 'editarPerfiles')).toBe(true);
    expect(puede('jefatura', 'editarPerfiles')).toBe(true);
    expect(puede('analista', 'editarPerfiles')).toBe(false);
    expect(puede('evaluador', 'editarPerfiles')).toBe(false);
  });
});
