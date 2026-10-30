import { describe, expect, it } from 'vitest';
import { opcionesConexion } from './db.js';

describe('opcionesConexion', () => {
  it('quita sslmode y desactiva la validación del certificado', () => {
    const opciones = opcionesConexion('postgresql://usuario:clave@host:5432/db?sslmode=require');
    expect(opciones.connectionString).toBe('postgresql://usuario:clave@host:5432/db');
    expect(opciones.ssl).toEqual({ rejectUnauthorized: false });
  });

  it('conserva los demás parámetros de la URL', () => {
    const opciones = opcionesConexion('postgresql://usuario:clave@host:5432/db?application_name=aqua&sslmode=require');
    expect(opciones.connectionString).toBe('postgresql://usuario:clave@host:5432/db?application_name=aqua');
  });
});
