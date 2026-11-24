// Simula una entrevista de Coordinador de Operaciones, ejecuta el informe IA
// real contra el asistente configurado y muestra cómo quedó ordenado el Excel.
// Uso: pnpm --filter backend simular:informe
import 'dotenv/config';
import { existsSync, readFileSync } from 'node:fs';
import * as XLSX from 'xlsx';
import pg from 'pg';

const API_URL = (process.env.API_URL ?? 'http://localhost:3000').replace(/\/+$/, '');
const USUARIO = process.env.API_USUARIO ?? '00000000-0000-4000-8000-000000000001';
const VTT = readFileSync(new URL('../src/modules/m365/entrevista-coordinador.vtt', import.meta.url), 'utf8');
const rutaCa = new URL('../certs/supabase-ca-2021.crt', import.meta.url);
const ca = existsSync(rutaCa) ? readFileSync(rutaCa, 'utf8') : null;
const url = new URL(process.env.DATABASE_URL);
url.searchParams.delete('sslmode');
const db = new pg.Client({
  connectionString: url.toString(),
  ssl: ca ? { ca, rejectUnauthorized: true } : { rejectUnauthorized: false },
});

async function api(ruta, opciones = {}) {
  const r = await fetch(`${API_URL}${ruta}`, {
    ...opciones,
    headers: { 'x-usuario-id': USUARIO, ...(opciones.headers ?? {}) },
  });
  const cuerpo = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(`${r.status} ${ruta}: ${JSON.stringify(cuerpo).slice(0, 600)}`);
  return cuerpo;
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

async function main() {
  await db.connect();
  const { rows } = await db.query(`
    select s.id, s.cargo, c.nombre, c.familia, c.correo
      from public.solicitudes s
      join public.candidatos c on c.id = s.candidato_id
     where s.cargo = 'Coordinador de Operaciones' and s.estado = 'Finalizada'
     order by s.fecha_solicitud desc limit 1`);
  const solicitud = rows[0];
  if (!solicitud) throw new Error('No hay un proceso finalizado de Coordinador de Operaciones. Ejecuta primero el seed.');

  await db.query(
    `update public.solicitudes
        set transcript_status = 'disponible', transcript_text = $2,
            transcript_url = null, informe_ia_estado = 'pendiente', informe_ia_en = null
      where id = $1`,
    [solicitud.id, VTT],
  );
  console.log(`Entrevista simulada: ${solicitud.nombre} — ${solicitud.cargo} (${solicitud.familia})`);

  const documento = await api(`/api/m365/solicitudes/${solicitud.id}/generar-informe-ia`, { method: 'POST' });
  console.log(`Informe IA generado: ${documento.nombreOriginal} (${documento.bytes} bytes)`);

  const accessToken = await tokenGraph();
  const { rows: workspace } = await db.query('select drive_id from public.workspace_m365 where id = 1');
  const r = await fetch(`https://graph.microsoft.com/v1.0/drives/${workspace[0].drive_id}/items/${documento.itemId}/content`, {
    headers: { authorization: `Bearer ${accessToken}` },
  });
  if (!r.ok) throw new Error(`No se pudo descargar el Excel desde SharePoint: ${r.status}`);
  const libro = XLSX.read(Buffer.from(await r.arrayBuffer()), { type: 'buffer' });

  const { rows: perfil } = await db.query(`
    select p.preguntas
      from public.perfiles_cargo p
      join public.cargos c on c.id = p.cargo_id
     where c.nombre = $1 and c.familia = $2 and p.estado = 'aprobado'
     order by p.version desc limit 1`,
    [solicitud.cargo, solicitud.familia]);
  const preguntas = perfil[0]?.preguntas ?? [];
  const filas = XLSX.utils.sheet_to_json(libro.Sheets['Preguntas y respuestas'], { header: 1, blankrows: false });
  const preguntasInforme = filas.slice(1).map((f) => String(f[0] ?? ''));
  const faltantes = preguntas.filter((p) => !preguntasInforme.includes(p));

  console.log('\n=== Orden del informe ===');
  for (const hoja of libro.SheetNames) {
    console.log(`\n[${hoja}]`);
    const contenido = XLSX.utils.sheet_to_json(libro.Sheets[hoja], { header: 1, blankrows: false });
    for (const fila of contenido.slice(0, 12)) {
      const texto = fila.map((c) => String(c ?? '')).join(' | ');
      if (texto.trim()) console.log(texto.slice(0, 220));
    }
  }

  console.log('\n=== Validación ===');
  console.log(`Preguntas de la pauta: ${preguntas.length}`);
  console.log(`Preguntas en el informe: ${preguntasInforme.length}`);
  console.log(`Preguntas faltantes: ${faltantes.length ? faltantes.join(' | ') : 'ninguna'}`);
  const conRespuesta = filas.slice(1).filter((f) => String(f[1] ?? '').trim() && !String(f[1]).includes('Sin evidencia'));
  console.log(`Preguntas con respuesta basada en la transcripción: ${conRespuesta.length}/${preguntas.length}`);

  if (faltantes.length) {
    console.error('El informe no incluye todas las preguntas del perfil.');
    process.exitCode = 1;
  }
  if (!conRespuesta.length) {
    console.error('La IA no respondió ninguna pregunta de la pauta.');
    process.exitCode = 1;
  }
}

try {
  await main();
} finally {
  await db.end();
}
