// Limpia el contenido del drive de SharePoint del workspace configurado.
// Por defecto solo lista y guarda un manifiesto. Para borrar:
//   node scripts/limpiar-sharepoint.mjs -- --aplicar
// Los elementos se mueven a la papelera de SharePoint (recuperables).
import 'dotenv/config';
import { writeFileSync } from 'node:fs';
import pg from 'pg';

const aplicar = process.argv.includes('--aplicar');
const limpiarPlanner = process.argv.includes('--planner');
const { DATABASE_URL, AZURE_TENANT_ID, AZURE_CLIENT_ID, AZURE_CLIENT_SECRET } = process.env;

if (!DATABASE_URL) {
  console.error('Falta DATABASE_URL en backend/.env');
  process.exit(1);
}
if (!AZURE_TENANT_ID || !AZURE_CLIENT_ID || !AZURE_CLIENT_SECRET) {
  console.error('Faltan AZURE_TENANT_ID, AZURE_CLIENT_ID o AZURE_CLIENT_SECRET en backend/.env');
  process.exit(1);
}

const url = new URL(DATABASE_URL);
url.searchParams.delete('sslmode');
const db = new pg.Client({ connectionString: url.toString(), ssl: { rejectUnauthorized: false } });

async function token() {
  const r = await fetch(`https://login.microsoftonline.com/${AZURE_TENANT_ID}/oauth2/v2.0/token`, {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'client_credentials',
      client_id: AZURE_CLIENT_ID,
      client_secret: AZURE_CLIENT_SECRET,
      scope: 'https://graph.microsoft.com/.default',
    }),
  });
  const datos = await r.json();
  if (!datos.access_token) throw new Error(`No se pudo autenticar con Graph: ${datos.error_description ?? datos.error}`);
  return datos.access_token;
}

async function principal() {
  await db.connect();
  const { rows } = await db.query('select drive_id, planner_plan_id from public.workspace_m365 where id = 1');
  if (!rows[0]) throw new Error('workspace_m365 no está configurado');
  return rows[0];
}

async function grafo(accessToken, ruta, opciones = {}) {
  const r = await fetch(`https://graph.microsoft.com/v1.0${ruta}`, {
    ...opciones,
    headers: { authorization: `Bearer ${accessToken}`, ...(opciones.headers ?? {}) },
  });
  if (r.status === 204) return { status: 204 };
  const cuerpo = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(`Graph ${r.status} en ${ruta}: ${cuerpo.error?.message ?? 'sin detalle'}`);
  return { status: r.status, cuerpo };
}

async function listarTodo(accessToken, driveId, itemId) {
  const base = itemId ? `/drives/${driveId}/items/${itemId}/children` : `/drives/${driveId}/root/children`;
  let siguiente = base;
  const items = [];
  while (siguiente) {
    const { cuerpo } = await grafo(accessToken, siguiente);
    items.push(...(cuerpo.value ?? []));
    siguiente = cuerpo['@odata.nextLink']?.replace('https://graph.microsoft.com/v1.0', '') ?? null;
  }
  return items;
}

async function recorrer(accessToken, driveId, item, ruta, manifiesto) {
  manifiesto.push({ id: item.id, nombre: item.name, ruta: `${ruta}/${item.name}`, carpeta: Boolean(item.folder), bytes: item.size ?? 0 });
  if (!item.folder) return;
  const hijos = await listarTodo(accessToken, driveId, item.id);
  for (const hijo of hijos) await recorrer(accessToken, driveId, hijo, `${ruta}/${item.name}`, manifiesto);
}

async function limpiarPlannerTareas(accessToken, planId) {
  const { rows } = await db.query('select planner_task_id from public.solicitudes where planner_task_id is not null');
  const vinculadas = new Set(rows.map((r) => r.planner_task_id));
  let siguiente = `/planner/plans/${planId}/tasks`;
  const tareas = [];
  while (siguiente) {
    const { cuerpo } = await grafo(accessToken, siguiente);
    tareas.push(...(cuerpo.value ?? []));
    siguiente = cuerpo['@odata.nextLink']?.replace('https://graph.microsoft.com/v1.0', '') ?? null;
  }
  let borradas = 0;
  for (const tarea of tareas) {
    if (!vinculadas.has(tarea.id)) continue;
    if (!aplicar) continue;
    await grafo(accessToken, `/planner/tasks/${tarea.id}`, { method: 'DELETE', headers: { 'if-match': tarea['@odata.etag'] ?? '*' } });
    borradas += 1;
  }
  console.log(`Planner: ${vinculadas.size} tareas vinculadas, ${aplicar ? `${borradas} borradas` : 'no se borró nada (dry-run)'}.`);
}

async function main() {
  const { drive_id: driveId, planner_plan_id: planId } = await principal();
  const accessToken = await token();
  const raiz = await listarTodo(accessToken, driveId, null);
  const manifiesto = [];
  for (const item of raiz) await recorrer(accessToken, driveId, item, '', manifiesto);

  const archivo = `/tmp/opencode/sharepoint-manifest-${new Date().toISOString().replace(/[:.]/g, '-')}.json`;
  writeFileSync(archivo, JSON.stringify({ driveId, generado: new Date().toISOString(), items: manifiesto }, null, 2));
  const carpetas = manifiesto.filter((i) => i.carpeta).length;
  const archivos = manifiesto.length - carpetas;
  console.log(`SharePoint: ${carpetas} carpetas y ${archivos} archivos en la raíz del drive.`);
  console.log(`Manifiesto: ${archivo}`);

  if (limpiarPlanner) await limpiarPlannerTareas(accessToken, planId);

  if (!aplicar) {
    console.log('Dry-run: no se borró nada. Agrega --aplicar para mover todo a la papelera.');
    return;
  }

  let borrados = 0;
  for (const item of raiz) {
    await grafo(accessToken, `/drives/${driveId}/items/${item.id}`, { method: 'DELETE' });
    borrados += 1;
    console.log(`Borrado: ${item.name}`);
  }
  console.log(`Listo: ${borrados} elementos de la raíz movidos a la papelera de SharePoint.`);
}

try {
  await main();
} finally {
  await db.end();
}
