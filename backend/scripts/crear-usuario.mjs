// Crea o actualiza un usuario interno con contraseña.
// Uso:
//   node scripts/crear-usuario.mjs --correo admin@empresa.cl --nombre "Admin" --rol admin
//   USUARIO_PASSWORD='...' node scripts/crear-usuario.mjs ...
// Si no se entrega contraseña, genera una y la imprime una sola vez.
import 'dotenv/config';
import { existsSync, readFileSync } from 'node:fs';
import { randomBytes, scryptSync } from 'node:crypto';
import pg from 'pg';

const ROLES = new Set(['admin', 'analista', 'evaluador', 'jefatura']);

function arg(nombre) {
  const i = process.argv.indexOf(`--${nombre}`);
  return i >= 0 ? process.argv[i + 1] : undefined;
}

const correo = (arg('correo') ?? '').trim().toLowerCase();
const nombre = (arg('nombre') ?? '').trim();
const rol = (arg('rol') ?? 'admin').trim();
const password = process.env.USUARIO_PASSWORD ?? arg('password') ?? randomBytes(9).toString('base64url');

if (!correo || !nombre) {
  console.error('Falta --correo o --nombre');
  process.exit(1);
}
if (!ROLES.has(rol)) {
  console.error(`Rol inválido: ${rol}. Usa admin, analista, evaluador o jefatura.`);
  process.exit(1);
}

const salt = randomBytes(16).toString('base64url');
const hash = scryptSync(password, salt, 64).toString('base64url');
const passwordHash = `scrypt$${salt}$${hash}`;

const rutaCa = new URL('../certs/supabase-ca-2021.crt', import.meta.url);
const ca = existsSync(rutaCa) ? readFileSync(rutaCa, 'utf8') : null;
const url = new URL(process.env.DATABASE_URL);
url.searchParams.delete('sslmode');
const db = new pg.Client({
  connectionString: url.toString(),
  ssl: ca ? { ca, rejectUnauthorized: true } : { rejectUnauthorized: false },
});

try {
  await db.connect();
  const { rows } = await db.query(
    `insert into public.usuarios (nombre, correo, rol, password_hash)
     values ($1, $2, $3, $4)
     on conflict (correo) do update
       set nombre = excluded.nombre,
           rol = excluded.rol,
           password_hash = excluded.password_hash
     returning id, nombre, correo, rol`,
    [nombre, correo, rol, passwordHash],
  );
  console.log(`OK ${rows[0].correo} · ${rows[0].rol} · id ${rows[0].id}`);
  if (!process.env.USUARIO_PASSWORD && !arg('password')) {
    console.log(`Contraseña generada (cópiala ahora): ${password}`);
  }
} finally {
  await db.end();
}
