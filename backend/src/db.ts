// Acceso a PostgreSQL. Los repositorios reciben `consultar` para poder
// reemplazarlo por un falso en los tests.
import pg from 'pg';
import { config } from './config.js';
import { HttpError } from './errores.js';

export type Consultar = <T = Record<string, unknown>>(sql: string, params?: unknown[]) => Promise<T[]>;

let pool: pg.Pool | null = null;

function obtenerPool(): pg.Pool {
  if (!config.databaseUrl) throw new HttpError(503, 'La base de datos no está configurada (falta DATABASE_URL en backend/.env)');
  pool ??= new pg.Pool({ connectionString: config.databaseUrl, ssl: { rejectUnauthorized: false } });
  return pool;
}

export const consultar: Consultar = async (sql, params = []) => {
  const r = await obtenerPool().query(sql, params);
  return r.rows;
};
