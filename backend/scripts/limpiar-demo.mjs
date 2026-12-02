// Limpia los datos demo de la base. Dry-run por defecto.
// Uso:
//   node scripts/limpiar-demo.mjs
//   node scripts/limpiar-demo.mjs --aplicar --confirmar BORRAR
//
// Antes de aplicar:
//   1. Backup de la base.
//   2. Crear al menos un usuario real con scripts/crear-usuario.mjs.
//   3. Limpiar SharePoint/Planner con scripts/limpiar-sharepoint.mjs --aplicar --planner.
import 'dotenv/config';
import { existsSync, readFileSync } from 'node:fs';
import pg from 'pg';

const aplicar = process.argv.includes('--aplicar');
const confirmado = process.argv.includes('--confirmar') && process.argv[process.argv.indexOf('--confirmar') + 1] === 'BORRAR';

const TABLAS = [
  'sync_outbox',
  'eventos_auditoria',
  'mensajes',
  'correos_bloqueados',
  'acceso_candidato',
  'solicitudes_derecho',
  'conversacion_mensajes',
  'conversaciones',
  'asistente_acciones',
  'documentos',
  'evaluaciones',
  'solicitudes',
  'postulaciones',
  'candidatos',
  'requisicion_aprobaciones',
  'requisiciones',
  'avisos',
  'preferencias_aviso',
];

const DEMO = `(correo like '%@demo.cl' or correo like '%@postulante.test' or correo like '%@correo.test')`;

const rutaCa = new URL('../certs/supabase-ca-2021.crt', import.meta.url);
const ca = existsSync(rutaCa) ? readFileSync(rutaCa, 'utf8') : null;
const url = new URL(process.env.DATABASE_URL);
url.searchParams.delete('sslmode');
const db = new pg.Client({
  connectionString: url.toString(),
  ssl: ca ? { ca, rejectUnauthorized: true } : { rejectUnauthorized: false },
});

async function resumen() {
  const cuentas = [];
  for (const tabla of TABLAS) {
    const { rows } = await db.query(`select count(*)::int n from public.${tabla}`);
    cuentas.push([tabla, rows[0].n]);
  }
  const { rows: [usuarios] } = await db.query(`
    select count(*)::int total,
           count(*) filter (where ${DEMO})::int demo
      from public.usuarios`);
  const { rows: dominios } = await db.query(`
    select split_part(correo, '@', 2) dominio, count(*)::int n
      from public.postulaciones group by 1 order by 2 desc`);
  return { cuentas, usuarios, dominios };
}

try {
  await db.connect();
  const { cuentas, usuarios, dominios } = await resumen();
  console.log('Tablas a vaciar:');
  for (const [tabla, n] of cuentas) console.log(`  ${tabla.padEnd(24)} ${n}`);
  console.log(`Usuarios: ${usuarios.total} (${usuarios.demo} demo)`);
  console.log('Postulaciones por dominio:', dominios.map((d) => `${d.dominio}=${d.n}`).join(', '));

  const reales = usuarios.total - usuarios.demo;
  if (reales === 0) {
    console.error('\nNo hay usuarios reales. Crea uno antes de limpiar:');
    console.error('  node scripts/crear-usuario.mjs --correo admin@empresa.cl --nombre "Admin" --rol admin');
    process.exit(1);
  }
  if (!aplicar) {
    console.log('\nDry-run: no se borró nada. Agrega --aplicar --confirmar BORRAR para ejecutar.');
    process.exit(0);
  }
  if (!confirmado) {
    console.error('\nFalta --confirmar BORRAR. No se borró nada.');
    process.exit(1);
  }

  await db.query('begin');
  await db.query(`truncate table ${TABLAS.map((t) => `public.${t}`).join(', ')} restart identity`);

  const { rows: [admin] } = await db.query(
    `select id from public.usuarios where not ${DEMO} order by creado_en limit 1`,
  );
  if (!admin) throw new Error('No quedó un usuario real para reasignar los catálogos');

  // Los perfiles aprobados y las plantillas editadas apuntan a usuarios demo.
  await db.query(
    `update public.perfiles_cargo set aprobado_por = $1
      where aprobado_por in (select id from public.usuarios where ${DEMO})`,
    [admin.id],
  );
  await db.query(
    `update public.plantillas_mensaje set actualizado_por = $1
      where actualizado_por in (select id from public.usuarios where ${DEMO})`,
    [admin.id],
  );

  const { rowCount } = await db.query(`delete from public.usuarios where ${DEMO}`);
  await db.query('commit');
  console.log(`\nListo. Usuarios demo eliminados: ${rowCount}.`);
  console.log('Siguiente: limpiar SharePoint/Planner y verificar el login con un usuario real.');
} catch (error) {
  await db.query('rollback').catch(() => {});
  console.error('Error:', error.message);
  process.exit(1);
} finally {
  await db.end();
}
