// Rellena postulaciones.cv_texto para CV cargados antes de que el portal
// guardara el texto extraído. Uso: pnpm --filter backend backfill:texto [-- --dry-run]
import 'dotenv/config';
import { existsSync, readFileSync } from 'node:fs';
import pg from 'pg';
import { extraerTexto } from '../src/modules/documentos/documentos.extraer.js';

interface FilaCv {
  id: string;
  correo: string;
  itemPropio: string | null;
  cvNombre: string | null;
  cvMime: string | null;
  docItem: string | null;
  docTexto: string | null;
}

const DRY_RUN = process.argv.includes('--dry-run');
const rutaCa = new URL('../certs/supabase-ca-2021.crt', import.meta.url);
const ca = existsSync(rutaCa) ? readFileSync(rutaCa, 'utf8') : null;

if (!process.env.DATABASE_URL) throw new Error('Falta DATABASE_URL');

const url = new URL(process.env.DATABASE_URL);
url.searchParams.delete('sslmode');
const db = new pg.Client({
  connectionString: url.toString(),
  ssl: ca ? { ca, rejectUnauthorized: true } : { rejectUnauthorized: false },
});

async function tokenGraph(): Promise<string> {
  const { AZURE_TENANT_ID, AZURE_CLIENT_ID, AZURE_CLIENT_SECRET } = process.env;
  if (!AZURE_TENANT_ID || !AZURE_CLIENT_ID || !AZURE_CLIENT_SECRET) {
    throw new Error('Faltan credenciales de Azure para descargar los CV');
  }
  const respuesta = await fetch(`https://login.microsoftonline.com/${AZURE_TENANT_ID}/oauth2/v2.0/token`, {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'client_credentials',
      client_id: AZURE_CLIENT_ID,
      client_secret: AZURE_CLIENT_SECRET,
      scope: 'https://graph.microsoft.com/.default',
    }),
  });
  const datos = await respuesta.json() as { access_token?: string; error_description?: string };
  if (!datos.access_token) throw new Error(`No se pudo autenticar con Graph: ${datos.error_description ?? 'sin token'}`);
  return datos.access_token;
}

async function descargarItem(accessToken: string, driveId: string, itemId: string): Promise<Buffer> {
  const metadatos = await fetch(`https://graph.microsoft.com/v1.0/drives/${encodeURIComponent(driveId)}/items/${encodeURIComponent(itemId)}`, {
    headers: { authorization: `Bearer ${accessToken}` },
  });
  if (!metadatos.ok) throw new Error(`Graph ${metadatos.status} al leer el CV`);
  const item = await metadatos.json() as { '@microsoft.graph.downloadUrl'?: string };
  const enlace = item['@microsoft.graph.downloadUrl'];
  if (!enlace) throw new Error('SharePoint no entregó un enlace de descarga');
  const archivo = await fetch(enlace);
  if (!archivo.ok) throw new Error(`No se pudo descargar el CV (${archivo.status})`);
  return Buffer.from(await archivo.arrayBuffer());
}

async function main() {
  await db.connect();

  const { rows: workspace } = await db.query<{ drive_id: string }>(
    'select drive_id from public.workspace_m365 where id = 1',
  );
  const driveId = workspace[0]?.drive_id;

  const { rows } = await db.query<FilaCv>(
    `select p.id, p.correo,
            p.cv_item_id as "itemPropio",
            p.cv_nombre as "cvNombre",
            p.cv_mime as "cvMime",
            doc.item_id as "docItem",
            doc.texto_extraido as "docTexto"
       from public.postulaciones p
       left join lateral (
         select d.item_id, d.texto_extraido
           from public.candidatos c
           join public.solicitudes s on s.candidato_id = c.id
           join public.documentos d on d.solicitud_id = s.id and d.tipo = 'cv'
          where lower(c.correo) = lower(p.correo)
            and (d.texto_extraido is not null or d.item_id is not null)
          order by d.creado_en desc
          limit 1
       ) doc on true
      where (p.cv_texto is null or btrim(p.cv_texto) = '')
        and p.cv_url is not null
      order by p.creado_en desc`,
  );

  console.log(`${rows.length} postulaciones sin texto${DRY_RUN ? ' (dry-run)' : ''}.`);
  if (!rows.length) return;

  let accessToken: string | null = null;
  let actualizadas = 0;
  const errores: string[] = [];

  for (const fila of rows) {
    try {
      let texto = fila.docTexto?.trim() || null;
      const itemId = fila.itemPropio ?? fila.docItem;

      if (!texto && itemId) {
        if (!driveId) throw new Error('workspace_m365 no está configurado');
        accessToken ??= await tokenGraph();
        const contenido = await descargarItem(accessToken, driveId, itemId);
        texto = await extraerTexto(contenido, fila.cvNombre ?? 'cv.pdf', fila.cvMime ?? 'application/octet-stream');
      }

      if (!texto) {
        errores.push(`${fila.correo}: sin texto extraíble`);
        continue;
      }

      if (!DRY_RUN) {
        await db.query('update public.postulaciones set cv_texto = $2 where id = $1', [fila.id, texto]);
      }
      actualizadas += 1;
      console.log(`${DRY_RUN ? 'OK (dry-run)' : 'OK'} ${fila.correo} · ${texto.length} caracteres`);
    } catch (error) {
      const detalle = error instanceof Error ? error.message : String(error);
      errores.push(`${fila.correo}: ${detalle}`);
      console.error(`FALLA ${fila.correo}: ${detalle}`);
    }
  }

  console.log(`\nResumen: ${actualizadas} ${DRY_RUN ? 'listas' : 'actualizadas'}, ${errores.length} con error.`);
  if (errores.length) {
    console.error('Requieren revisión manual:');
    for (const error of errores) console.error(`  - ${error}`);
    process.exitCode = 1;
  }
}

try {
  await main();
} finally {
  await db.end();
}
