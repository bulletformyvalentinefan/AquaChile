// Verifica que el entorno tenga datos completos y archivos reales en SharePoint.
// Uso: pnpm --filter backend verificar:demo
import 'dotenv/config';
import { existsSync, readFileSync } from 'node:fs';
import pg from 'pg';

const rutaCa = new URL('../certs/supabase-ca-2021.crt', import.meta.url);
const ca = existsSync(rutaCa) ? readFileSync(rutaCa, 'utf8') : null;
const url = new URL(process.env.DATABASE_URL);
url.searchParams.delete('sslmode');
const db = new pg.Client({
  connectionString: url.toString(),
  ssl: ca ? { ca, rejectUnauthorized: true } : { rejectUnauthorized: false },
});

const fallos = [];
function revisar(condicion, mensaje) {
  if (!condicion) fallos.push(mensaje);
  console.log(`${condicion ? 'OK ' : 'FALLA'}  ${mensaje}`);
}

async function tokenGraph() {
  const r = await fetch(`https://login.microsoftonline.com/${process.env.AZURE_TENANT_ID}/oauth2/v2.0/token`, {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'client_credentials',
      client_id: process.env.AZURE_CLIENT_ID,
      client_secret: process.env.AZURE_CLIENT_SECRET,
      scope: 'https://graph.microsoft.com/.default',
    }),
  });
  const datos = await r.json();
  if (!datos.access_token) throw new Error(`No se pudo autenticar con Graph: ${datos.error_description ?? datos.error}`);
  return datos.access_token;
}

async function grafo(accessToken, ruta) {
  const r = await fetch(`https://graph.microsoft.com/v1.0${ruta}`, { headers: { authorization: `Bearer ${accessToken}` } });
  if (!r.ok) throw new Error(`Graph ${r.status} en ${ruta}`);
  return r.json();
}

async function main() {
  await db.connect();

  const cuenta = async (tabla, where = '') => {
    const { rows } = await db.query(`select count(*)::int n from public.${tabla}${where ? ` where ${where}` : ''}`);
    return rows[0].n;
  };

  const { rows: [resumen] } = await db.query(`
    select (select count(*)::int from public.usuarios) usuarios,
           (select count(*)::int from public.cargos) cargos,
           (select count(*)::int from public.perfiles_cargo where estado = 'aprobado') perfiles,
           (select count(*)::int from public.requisiciones) requisiciones,
           (select count(*)::int from public.solicitudes) solicitudes,
           (select count(*)::int from public.evaluaciones) evaluaciones,
           (select count(*)::int from public.postulaciones) postulaciones,
           (select count(*)::int from public.documentos) documentos`);
  const { usuarios, cargos, perfiles, requisiciones, solicitudes, evaluaciones, postulaciones, documentos } = resumen;

  revisar(usuarios === 8, `usuarios: ${usuarios} (esperado 8)`);
  revisar(cargos === 27, `cargos: ${cargos} (esperado 27)`);
  revisar(perfiles === 27, `perfiles aprobados: ${perfiles} (esperado 27)`);
  revisar(requisiciones === 9, `requisiciones: ${requisiciones} (esperado 9)`);
  revisar(solicitudes === 60, `procesos: ${solicitudes} (esperado 60)`);
  revisar(evaluaciones === 40, `evaluaciones: ${evaluaciones} (esperado 40)`);
  revisar(postulaciones === 100, `postulaciones: ${postulaciones} (esperado 100)`);

  const familias = await db.query(`
    select c.familia, count(p.id)::int n
      from public.cargos c
      left join public.perfiles_cargo p on p.cargo_id = c.id and p.estado = 'aprobado' and jsonb_array_length(p.preguntas) > 0
     group by c.familia
     order by c.familia`);
  revisar(familias.rows.length === 14, `familias con cargos: ${familias.rows.length} (esperado 14)`);
  revisar(familias.rows.every((f) => f.n > 0), `familias sin perfil con preguntas: ${familias.rows.filter((f) => f.n === 0).map((f) => f.familia).join(', ') || 'ninguna'}`);

  const coordinador = await db.query(`
    select p.preguntas
      from public.perfiles_cargo p
      join public.cargos c on c.id = p.cargo_id
     where c.nombre = 'Coordinador de Operaciones' and p.estado = 'aprobado'`);
  revisar(
    Boolean(coordinador.rows[0] && coordinador.rows[0].preguntas.length >= 7),
    'Coordinador de Operaciones tiene al menos 7 preguntas profesionales',
  );

  const docFalsos = await cuenta('documentos', "url is null or url like '%example.invalid%' or item_id is null or bytes < 1000");
  revisar(docFalsos === 0, `documentos con enlace o item inválido: ${docFalsos}`);
  revisar(documentos >= 80, `documentos en la base: ${documentos} (esperado al menos 80)`);

  const cvProcesos = await cuenta('documentos', "tipo = 'cv'");
  revisar(cvProcesos === 60, `CV de procesos: ${cvProcesos} (esperado 60)`);
  const informes = await cuenta('documentos', "tipo = 'informe'");
  revisar(informes === 20, `informes: ${informes} (esperado 20, uno de ellos con IA)`);

  const postConCv = await cuenta('postulaciones', "estado in ('Pendiente','Rechazada') and cv_url is not null");
  revisar(postConCv === 40, `CV en postulaciones pendientes/rechazadas: ${postConCv} (esperado 40)`);
  const postSinTexto = await cuenta('postulaciones', "cv_url is not null and (cv_texto is null or btrim(cv_texto) = '')");
  revisar(postSinTexto === 0, `CV con enlace y sin texto extraído: ${postSinTexto}`);

  const basura = await db.query(`
    select nombre from public.candidatos
     where lower(nombre) similar to '%(prueba|test|pepe|sadasda|jeremias|ficticio)%'
     union all
    select nombre from public.postulaciones
     where lower(nombre) similar to '%(prueba|test|pepe|sadasda|jeremias|ficticio)%'`);
  revisar(basura.rows.length === 0, `nombres de prueba: ${basura.rows.map((r) => r.nombre).join(', ') || 'ninguno'}`);

  const duplicados = await db.query(`
    select correo, count(*)::int n from public.postulaciones group by correo having count(*) > 1`);
  revisar(duplicados.rows.length === 0, `correos duplicados en postulaciones: ${duplicados.rows.length}`);

  const ia = await db.query(`
    select s.id, s.transcript_text, s.informe_ia_estado, d.item_id, d.url
      from public.solicitudes s
      left join public.documentos d on d.solicitud_id = s.id and d.tipo = 'informe'
     where s.cargo = 'Coordinador de Operaciones' and s.informe_ia_estado = 'listo'
     order by s.fecha_solicitud desc limit 1`);
  revisar(Boolean(ia.rows[0]), 'existe un informe IA del cargo Coordinador de Operaciones');
  if (ia.rows[0]) {
    revisar(Boolean(ia.rows[0].transcript_text), 'la solicitud del informe IA conserva la transcripción');
    revisar(Boolean(ia.rows[0].item_id), 'el informe IA tiene item_id de SharePoint');
  }

  if (!process.env.AZURE_TENANT_ID || !process.env.AZURE_CLIENT_ID || !process.env.AZURE_CLIENT_SECRET) {
    revisar(false, 'credenciales Azure presentes para verificar SharePoint');
  } else {
    const accessToken = await tokenGraph();
    const { rows: workspace } = await db.query('select drive_id from public.workspace_m365 where id = 1');
    revisar(Boolean(workspace[0]), 'workspace_m365 configurado');
    if (workspace[0]) {
      const driveId = workspace[0].drive_id;
      const { rows: carpetas } = await db.query(`
        select s.id, s.sharepoint_folder_id, c.nombre, c.cargo
          from public.solicitudes s
          join public.candidatos c on c.id = s.candidato_id
         where s.sharepoint_folder_id is not null`);
      revisar(carpetas.length === 60, `carpetas de procesos: ${carpetas.length} (esperado 60)`);
      let conCv = 0;
      let conInforme = 0;
      for (const fila of carpetas) {
        const hijos = await grafo(accessToken, `/drives/${driveId}/items/${fila.sharepoint_folder_id}/children`);
        const nombres = (hijos.value ?? []).map((h) => h.name.toLowerCase());
        if (nombres.some((n) => n.startsWith('cv ') && n.endsWith('.pdf'))) conCv += 1;
        if (nombres.some((n) => n.startsWith('informe ') && n.endsWith('.xlsx'))) conInforme += 1;
      }
      revisar(conCv === 60, `carpetas con CV en SharePoint: ${conCv}/60`);
      revisar(conInforme >= 20, `carpetas con informe en SharePoint: ${conInforme}/20`);
      const raiz = await grafo(accessToken, `/drives/${driveId}/root/children`);
      revisar(
        (raiz.value ?? []).some((x) => x.name === 'Postulaciones pendientes'),
        'existe la carpeta Postulaciones pendientes',
      );
    }
  }

  if (fallos.length) {
    console.error(`\n${fallos.length} verificación(es) fallaron.`);
    process.exitCode = 1;
  } else {
    console.log('\nVerificación completa: todo en orden.');
  }
}

try {
  await main();
} finally {
  await db.end();
}
