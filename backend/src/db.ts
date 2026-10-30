// Acceso a PostgreSQL. Los repositorios reciben `consultar` para poder
// reemplazarlo por un falso en los tests.
import pg from 'pg';
import { config } from './config.js';
import { HttpError } from './errores.js';

export type Consultar = <T = Record<string, unknown>>(sql: string, params?: unknown[]) => Promise<T[]>;

let pool: pg.Pool | null = null;

// Supabase entrega URLs con `sslmode=require`. En versiones recientes de `pg`
// eso fuerza la validación del certificado del pooler; como el backend ya
// configura SSL explícitamente, quitamos el parámetro para evitar el error
// "self-signed certificate in certificate chain".
export function opcionesConexion(databaseUrl: string) {
  const url = new URL(databaseUrl);
  url.searchParams.delete('sslmode');
  return { connectionString: url.toString(), ssl: { rejectUnauthorized: false } };
}

function obtenerPool(): pg.Pool {
  if (!config.databaseUrl) throw new HttpError(503, 'La base de datos no está configurada (falta DATABASE_URL en backend/.env)');
  pool ??= new pg.Pool(opcionesConexion(config.databaseUrl));
  return pool;
}

export const consultar: Consultar = async (sql, params = []) => {
  const r = await obtenerPool().query(sql, params);
  return r.rows;
};
