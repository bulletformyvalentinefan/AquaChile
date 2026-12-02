import { describe, expect, it } from 'vitest';
import { ROLES } from '../lib/catalogos';
import { destinoSeguro, puede } from './SesionContext';
import type { Usuario } from '../lib/types';

const evaluador: Usuario = {
  id: 'e1',
  nombre: 'Evaluador Uno',
  correo: 'evaluador1@aquachile.com',
  rol: 'evaluador',
};
const admin: Usuario = {
  id: 'a1',
  nombre: 'Admin',
  correo: 'admin@aquachile.com',
  rol: 'admin',
};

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

  it('reserva las estadísticas globales para admin y analista', () => {
    expect(puede('admin', 'verEstadisticas')).toBe(true);
    expect(puede('analista', 'verEstadisticas')).toBe(true);
    expect(puede('jefatura', 'verEstadisticas')).toBe(false);
    expect(puede('evaluador', 'verEstadisticas')).toBe(false);
  });
});

describe('destino después del login', () => {
  it('manda al evaluador a su lista y no a una solicitud vieja', () => {
    expect(destinoSeguro(evaluador, '/solicitudes/20000000-0000-4000-8000-000000000001')).toBe('/solicitudes');
    expect(destinoSeguro(evaluador, '/postulaciones')).toBe('/panel');
    expect(destinoSeguro(evaluador, '/panel')).toBe('/panel');
  });

  it('conserva el deep link de una solicitud para admin y analista', () => {
    expect(destinoSeguro(admin, '/solicitudes/20000000-0000-4000-8000-000000000001')).toBe('/solicitudes/20000000-0000-4000-8000-000000000001');
    expect(destinoSeguro(admin, '/candidatos/10000000-0000-4000-8000-000000000001')).toBe('/candidatos/10000000-0000-4000-8000-000000000001');
  });
});
