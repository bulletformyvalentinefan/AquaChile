// Acceso a PostgreSQL. Los repositorios reciben `consultar` para poder
// reemplazarlo por un falso en los tests.
import { existsSync, readFileSync } from 'node:fs';
import pg from 'pg';
import { config } from './config.js';
import { HttpError } from './errores.js';

export type Consultar = <T = Record<string, unknown>>(sql: string, params?: unknown[]) => Promise<T[]>;

let pool: pg.Pool | null = null;

// Certificado raíz de Supabase incluido en el repositorio. Así la conexión
// TLS se valida de verdad en vez de desactivar `rejectUnauthorized`.
const rutaCa = new URL('../certs/supabase-ca-2021.crt', import.meta.url);

function leerCa(): string | null {
  try {
    return existsSync(rutaCa) ? readFileSync(rutaCa, 'utf8') : null;
  } catch {
    return null;
  }
}

// Supabase entrega URLs con `sslmode=require`. En versiones recientes de `pg`
// eso fuerza la validación del certificado del pooler; como configuramos SSL
// explícitamente, quitamos el parámetro para evitar duplicarlo.
export function opcionesConexion(databaseUrl: string): pg.PoolConfig {
  const url = new URL(databaseUrl);
  url.searchParams.delete('sslmode');

  const ca = leerCa();
  if (!ca) {
    if (config.esProduccion) {
      throw new Error('No se encontró certs/supabase-ca-2021.crt: no se permite TLS sin validar en producción.');
    }
    console.warn('⚠ No se encontró certs/supabase-ca-2021.crt: la conexión TLS no validará el certificado (solo desarrollo).');
  }

  return {
    connectionString: url.toString(),
    ssl: ca ? { ca, rejectUnauthorized: true } : { rejectUnauthorized: false },
    max: 5,
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: 5_000,
    application_name: 'aquachile-api',
  };
}

function obtenerPool(): pg.Pool {
  if (!config.databaseUrl) {
    throw new HttpError(503, 'La base de datos no está configurada (falta DATABASE_URL)');
  }
  if (!pool) {
    pool = new pg.Pool(opcionesConexion(config.databaseUrl));
    // Sin este listener, un error de un cliente idle puede terminar el proceso.
    pool.on('error', (error) => {
      console.error('Error inesperado del pool PostgreSQL:', error.message);
    });
  }
  return pool;
}

export const consultar: Consultar = async (sql, params = []) => {
  const r = await obtenerPool().query(sql, params);
  return r.rows;
};

// Readiness: comprueba que la base responde. No se usa en liveness para no
// reiniciar el pod cuando Supabase tiene una caída temporal.
export async function verificarBase(): Promise<boolean> {
  try {
    await consultar('select 1');
    return true;
  } catch {
    return false;
  }
}

export async function cerrarPool(): Promise<void> {
  if (!pool) return;
  const actual = pool;
  pool = null;
  await actual.end();
}
