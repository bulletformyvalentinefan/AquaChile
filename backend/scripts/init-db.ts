// Crea las tablas y carga los datos ficticios: pnpm --filter backend db:init
import { readFile } from 'node:fs/promises';
import pg from 'pg';
import { config } from '../src/config.js';
import { opcionesConexion } from '../src/db.js';

if (!config.databaseUrl) {
  console.error('Falta DATABASE_URL en backend/.env');
  process.exit(1);
}

const cliente = new pg.Client(opcionesConexion(config.databaseUrl));
await cliente.connect();
try {
  for (const archivo of ['schema.sql', 'seed.sql']) {
    await cliente.query(await readFile(new URL(`../../database/${archivo}`, import.meta.url), 'utf8'));
    console.log(`✓ ${archivo}`);
  }
} finally {
  await cliente.end();
}
