// Genera los CV e informes del entorno y los sube a SharePoint.
// Uso: pnpm --filter backend seed:cvs
// Requiere el backend escuchando en API_URL y el workspace M365 configurado.
import 'dotenv/config';
import { existsSync, readFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import pg from 'pg';

const API_URL = (process.env.API_URL ?? 'http://localhost:3000').replace(/\/+$/, '');
const USUARIO = process.env.API_USUARIO ?? '00000000-0000-4000-8000-000000000001';
const CON_INFORMES = !process.argv.includes('--sin-informes');
const MAX_LINEAS = 96;

const rutaCa = new URL('../certs/supabase-ca-2021.crt', import.meta.url);
const ca = existsSync(rutaCa) ? readFileSync(rutaCa, 'utf8') : null;

const PERFILES_CARGO = {
  'Operador de planta': { area: 'operación de planta y turnos rotativos', estudios: 'Enseñanza media completa', curso: 'Manipulación de alimentos y seguridad industrial', habilidades: ['Trabajo en turnos', 'Seguridad industrial', 'Manejo de maquinaria', 'Trabajo en equipo'] },
  'Operador de máquina': { area: 'operación de equipos de proceso', estudios: 'Enseñanza media completa', curso: 'Operación de equipos y control de calidad', habilidades: ['Operación de equipos', 'Control de calidad', 'Seguridad', 'Registro de producción'] },
  'Operador de grúa': { area: 'operación de grúas y movimiento de carga', estudios: 'Técnico en operaciones portuarias', curso: 'Licencia de operador de grúa horquilla', habilidades: ['Operación de grúa', 'Carga y descarga', 'Prevención de riesgos', 'Coordinación de patio'] },
  'Técnico de cultivo': { area: 'cultivo y manejo de salmones', estudios: 'Técnico en acuicultura', curso: 'Bienestar animal y bioseguridad', habilidades: ['Manejo de peces', 'Bioseguridad', 'Registro de datos', 'Trabajo en turnos'] },
  'Asistente administrativo': { area: 'administración, compras y control documental', estudios: 'Técnico en administración de empresas', curso: 'Excel avanzado y gestión documental', habilidades: ['Excel avanzado', 'Redacción de documentos', 'Atención de proveedores', 'Orden y método'] },
  'Encargado de bodega': { area: 'bodega, inventario y logística', estudios: 'Técnico en logística', curso: 'Gestión de inventarios y WMS', habilidades: ['Control de inventario', 'Recepción de mercadería', 'Uso de montacargas', 'Trazabilidad'] },
  'Contador general': { area: 'contabilidad general, tributación y finanzas', estudios: 'Contador auditor', curso: 'Diplomado en tributación y normativa contable', habilidades: ['Contabilidad general', 'Declaraciones de impuestos', 'Conciliaciones bancarias', 'ERP y Excel avanzado'] },
  'Técnico de mantención': { area: 'mantención preventiva y correctiva de equipos', estudios: 'Técnico en mecánica industrial', curso: 'Soldadura y trabajos en altura', habilidades: ['Mantención preventiva', 'Lectura de planos', 'Diagnóstico de fallas', 'Seguridad industrial'] },
  'Asistente de laboratorio': { area: 'análisis de laboratorio y control de calidad', estudios: 'Técnico en laboratorio químico', curso: 'Buenas prácticas de laboratorio', habilidades: ['Muestreo', 'Análisis fisicoquímico', 'Registro de resultados', 'Normas ISO'] },
  'Técnico en acuicultura': { area: 'cultivo y producción de salmónidos', estudios: 'Técnico en acuicultura', curso: 'Sanidad acuícola y bioseguridad', habilidades: ['Manejo de centros de cultivo', 'Bioseguridad', 'Registro productivo', 'Trabajo en turnos'] },
  'Maestro electricista': { area: 'electricidad industrial y mantención eléctrica', estudios: 'Técnico en electricidad industrial', curso: 'Certificación SEC clase D', habilidades: ['Electricidad industrial', 'Tableros eléctricos', 'Automatización', 'Normativa SEC'] },
  'Mecánico industrial': { area: 'mantención mecánica de equipos industriales', estudios: 'Técnico en mecánica industrial', curso: 'Certificación en soldadura', habilidades: ['Mantención mecánica', 'Lectura de planos', 'Herramientas industriales', 'Diagnóstico de fallas'] },
  'Ingeniero de procesos': { area: 'procesos productivos y mejora continua', estudios: 'Ingeniería civil industrial', curso: 'Diplomado en gestión de procesos', habilidades: ['Mejora continua', 'Indicadores', 'Análisis de datos', 'Gestión de proyectos'] },
  'Analista de calidad': { area: 'calidad, laboratorio y control de procesos', estudios: 'Título profesional universitario', curso: 'Diplomado en sistemas de gestión de calidad', habilidades: ['Control de calidad', 'Normas ISO', 'Análisis de laboratorio', 'Reportes técnicos'] },
  'Analista de RRHH': { area: 'administración de personas y remuneraciones', estudios: 'Psicología o Ingeniería en administración', curso: 'Diplomado en gestión de personas', habilidades: ['Reclutamiento', 'Remuneraciones', 'Legislación laboral', 'Excel avanzado'] },
  'Coordinador de Operaciones': { area: 'coordinación de operaciones y equipos', estudios: 'Ingeniería civil industrial o carrera afín', curso: 'Diplomado en gestión de operaciones', habilidades: ['Planificación operativa', 'Indicadores', 'Liderazgo de equipos', 'Mejora continua'] },
  'Coordinador de Logística': { area: 'coordinación logística y cadena de suministro', estudios: 'Ingeniería en logística o carrera afín', curso: 'Diplomado en cadena de suministro', habilidades: ['Planificación logística', 'Gestión de proveedores', 'Indicadores', 'Negociación'] },
  'Biólogo marino': { area: 'biología marina y cultivo de salmónidos', estudios: 'Biología marina', curso: 'Diplomado en acuicultura sostenible', habilidades: ['Monitoreo ambiental', 'Análisis de datos', 'Muestreo', 'Informes técnicos'] },
  'Nutricionista': { area: 'nutrición y alimentación institucional', estudios: 'Nutrición y dietética', curso: 'Diplomado en alimentación saludable', habilidades: ['Evaluación nutricional', 'Educación alimentaria', 'Normativa sanitaria', 'Atención de personas'] },
  'Médico veterinario': { area: 'salud y bienestar animal', estudios: 'Medicina veterinaria', curso: 'Diplomado en sanidad acuícola', habilidades: ['Diagnóstico clínico', 'Bioseguridad', 'Bienestar animal', 'Registro sanitario'] },
  'Prevención de riesgos': { area: 'prevención de riesgos y cumplimiento normativo', estudios: 'Ingeniería en prevención de riesgos', curso: 'Diplomado en seguridad y salud ocupacional', habilidades: ['Auditorías', 'Normativa laboral', 'Capacitación', 'Gestión de incidentes'] },
  'Supervisor de turno': { area: 'supervisión de turnos y equipos de trabajo', estudios: 'Técnico o Ingeniería en producción', curso: 'Liderazgo y gestión de equipos', habilidades: ['Liderazgo', 'Planificación de turnos', 'Seguridad', 'Resolución de conflictos'] },
  'Jefe de producción': { area: 'jefatura de producción y planificación', estudios: 'Ingeniería civil industrial o carrera afín', curso: 'Diplomado en gestión de operaciones', habilidades: ['Gestión de equipos', 'Planificación', 'Presupuesto', 'Mejora continua'] },
  'Jefe de logística': { area: 'logística y cadena de suministro', estudios: 'Ingeniería en logística o carrera afín', curso: 'Diplomado en gestión de cadena de suministro', habilidades: ['Gestión de inventario', 'Transporte', 'Negociación', 'Planificación'] },
  'Subgerente de Operaciones': { area: 'gestión de operaciones y resultados', estudios: 'Ingeniería civil industrial o carrera afín', curso: 'MBA o diplomado en gestión', habilidades: ['Gestión de resultados', 'Presupuesto', 'Liderazgo', 'Mejora continua'] },
  'Gerente de Planta': { area: 'dirección de planta y operaciones', estudios: 'Ingeniería civil industrial o carrera afín', curso: 'Programa de alta dirección', habilidades: ['Estrategia', 'Gestión de personas', 'Resultados', 'Seguridad'] },
  'Gerente de Unidad': { area: 'dirección de unidades de negocio', estudios: 'Ingeniería comercial o carrera afín', curso: 'Programa de alta dirección', habilidades: ['Estrategia', 'Presupuesto', 'Stakeholders', 'Liderazgo'] },
};

const EMPRESAS = [
  'AquaChile S.A.',
  'Salmones del Sur',
  'Cultivos Marinos Chiloé',
  'Alimentos del Pacífico',
  'Servicios Industriales Austral',
  'Pesquera del Estrecho',
  'Logística Austral',
];

function escapar(texto) {
  return texto.replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)');
}

function envolver(texto, max = MAX_LINEAS) {
  const palabras = texto.split(/\s+/);
  const lineas = [];
  let actual = '';
  for (const palabra of palabras) {
    if ((actual + ' ' + palabra).trim().length > max) {
      lineas.push(actual.trim());
      actual = palabra;
    } else {
      actual = `${actual} ${palabra}`;
    }
  }
  if (actual.trim()) lineas.push(actual.trim());
  return lineas;
}

function construirPdf(lineas) {
  const contenido = lineas
    .map(({ texto, tamano, negrita, y }) =>
      `BT /${negrita ? 'F2' : 'F1'} ${tamano} Tf 50 ${y} Td (${escapar(texto)}) Tj ET`)
    .join('\n');
  const objetos = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 4 0 R /F2 5 0 R >> >> /Contents 6 0 R >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>',
    `<< /Length ${Buffer.byteLength(contenido, 'latin1')} >>\nstream\n${contenido}\nendstream`,
  ];
  let salida = '%PDF-1.4\n';
  const offsets = [];
  objetos.forEach((cuerpo, i) => {
    offsets.push(Buffer.byteLength(salida, 'latin1'));
    salida += `${i + 1} 0 obj\n${cuerpo}\nendobj\n`;
  });
  const inicioXref = Buffer.byteLength(salida, 'latin1');
  salida += `xref\n0 ${objetos.length + 1}\n0000000000 65535 f \n`;
  for (const offset of offsets) salida += `${String(offset).padStart(10, '0')} 00000 n \n`;
  salida += `trailer\n<< /Size ${objetos.length + 1} /Root 1 0 R >>\nstartxref\n${inicioXref}\n%%EOF\n`;
  return Buffer.from(salida, 'latin1');
}

function curriculo({ nombre, cargo, correo, telefono, familia, n, fecha }) {
  const perfil = PERFILES_CARGO[cargo] ?? {
    area: 'operaciones y servicios del área',
    estudios: 'Formación técnica o profesional afín',
    curso: 'Capacitación en seguridad y calidad',
    habilidades: ['Trabajo en equipo', 'Orientación a resultados', 'Seguridad', 'Mejora continua'],
  };
  const anios = 5 + (n % 9);
  const ingreso = 2026 - anios;
  const empresa1 = EMPRESAS[n % EMPRESAS.length];
  const empresa2 = EMPRESAS[(n + 2) % EMPRESAS.length];
  const lineas = [];
  let y = 790;
  const agregar = (texto, tamano = 9.5, negrita = false, salto = 14) => {
    lineas.push({ texto, tamano, negrita, y });
    y -= salto;
  };
  const parrafo = (texto, tamano = 9.5, salto = 13) => {
    for (const linea of envolver(texto)) agregar(linea, tamano, false, salto);
  };
  const seccion = (titulo) => {
    y -= 6;
    agregar(titulo.toUpperCase(), 10, true, 16);
  };

  agregar('Currículum Vitae', 18, true, 26);
  agregar(nombre, 14, true, 20);
  agregar(cargo, 11, false, 16);
  agregar(`${correo}  |  ${telefono}`, 9, false, 10);
  agregar('Puerto Montt, Chile  |  Disponibilidad inmediata', 9, false, 22);

  seccion('Resumen Profesional');
  parrafo(`Profesional con ${anios} años de experiencia en ${perfil.area}. Orientado a resultados, al trabajo en equipo y al cumplimiento de los estándares de seguridad y calidad de la operación.`);

  seccion('Experiencia Laboral');
  agregar(`${empresa1} — ${cargo}`, 9.5, true, 12);
  agregar(`${ingreso} – 2026  |  Región de Los Lagos`, 8.5, false, 12);
  parrafo(`Responsable de la planificación diaria del área, coordinación con equipos de turno, registro de indicadores y cumplimiento de los procedimientos de ${perfil.area}.`);
  parrafo('Logros: implementación de mejoras en el control operativo y acompañamiento a nuevos integrantes del equipo.');
  y -= 2;
  agregar(`${empresa2} — ${cargo}`, 9.5, true, 12);
  agregar(`${ingreso - 3} – ${ingreso}  |  Región de Los Lagos`, 8.5, false, 12);
  parrafo('Ejecución de labores operativas, control de equipos y apoyo en la planificación del área, con foco en seguridad y continuidad del proceso.');

  seccion('Formación');
  agregar(perfil.estudios, 9.5, true, 12);
  agregar(perfil.curso, 9, false, 12);

  seccion('Competencias');
  parrafo(perfil.habilidades.join('  |  '));

  seccion('Referencias');
  parrafo('Referencias profesionales disponibles a solicitud.');

  return {
    pdf: construirPdf(lineas),
    texto: [
      `Currículum de ${nombre}`,
      `Cargo: ${cargo} (${familia})`,
      `Contacto: ${correo} / ${telefono}`,
      `Experiencia: ${anios} años en ${perfil.area}.`,
      `Estudios: ${perfil.estudios}.`,
      `Competencias: ${perfil.habilidades.join(', ')}.`,
      `Solicitud registrada el ${fecha}.`,
    ].join('\n'),
  };
}

async function api(ruta, opciones = {}) {
  const r = await fetch(`${API_URL}${ruta}`, {
    ...opciones,
    headers: { 'x-usuario-id': USUARIO, ...(opciones.headers ?? {}) },
  });
  if (!r.ok) {
    const detalle = await r.text().catch(() => '');
    throw new Error(`${r.status} ${ruta}: ${detalle.slice(0, 300)}`);
  }
  return r.json().catch(() => ({}));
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

async function grafo(accessToken, ruta, opciones = {}) {
  const r = await fetch(`https://graph.microsoft.com/v1.0${ruta}`, {
    ...opciones,
    headers: { authorization: `Bearer ${accessToken}`, ...(opciones.headers ?? {}) },
  });
  if (!r.ok) throw new Error(`Graph ${r.status} en ${ruta}: ${(await r.text()).slice(0, 300)}`);
  return r.status === 204 ? null : r.json();
}

async function asegurarCarpeta(accessToken, driveId, segmentos) {
  let parentId = null;
  for (const nombre of segmentos) {
    const ruta = parentId ? `/drives/${driveId}/items/${parentId}/children` : `/drives/${driveId}/root/children`;
    const lista = await grafo(accessToken, ruta);
    let item = (lista.value ?? []).find((x) => x.folder && x.name === nombre);
    if (!item) {
      const creada = await grafo(accessToken, parentId ? `/drives/${driveId}/items/${parentId}/children` : `/drives/${driveId}/root/children`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ name: nombre, folder: {}, '@microsoft.graph.conflictBehavior': 'replace' }),
      });
      item = creada;
    }
    parentId = item.id;
  }
  return parentId;
}

const url = new URL(process.env.DATABASE_URL);
url.searchParams.delete('sslmode');
const db = new pg.Client({
  connectionString: url.toString(),
  ssl: ca ? { ca, rejectUnauthorized: true } : { rejectUnauthorized: false },
});
await db.connect();

try {
  const { rows: procesos } = await db.query(`
    select s.id, c.nombre, c.cargo, c.correo, c.telefono, c.familia, s.estado,
           to_char(s.fecha_solicitud, 'YYYY-MM-DD') as fecha,
           row_number() over (order by s.fecha_solicitud, s.id) as n
      from public.solicitudes s
      join public.candidatos c on c.id = s.candidato_id
     order by s.fecha_solicitud, s.id`);

  const { rows: existentes } = await db.query(`select solicitud_id, tipo from public.documentos`);
  const yaTiene = new Set(existentes.map((d) => `${d.solicitud_id}:${d.tipo}`));

  let cvs = 0;
  let informes = 0;
  for (const fila of procesos) {
    const n = Number(fila.n);
    if (!yaTiene.has(`${fila.id}:cv`)) {
      const { pdf, texto } = curriculo({ ...fila, n });
      await api(`/api/solicitudes/${fila.id}/documentos/cv`, {
        method: 'PUT',
        headers: {
          'content-type': 'application/octet-stream',
          'x-nombre-archivo': encodeURIComponent(`CV - ${fila.nombre}.pdf`),
          'x-mime': 'application/pdf',
        },
        body: pdf,
      });
      await db.query(
        `update public.postulaciones
            set cv_url = (select url from public.documentos where solicitud_id = $1 and tipo = 'cv'),
                cv_nombre = $2, cv_mime = 'application/pdf', cv_bytes = $3, cv_texto = $5
          where correo = $4`,
        [fila.id, `CV - ${fila.nombre}.pdf`, pdf.length, fila.correo, texto],
      );
      await db.query(
        `update public.documentos set texto_extraido = $2
          where solicitud_id = $1 and tipo = 'cv'`,
        [fila.id, texto],
      );
      // La postulación aceptada conserva el mismo texto que su documento CV.
      await db.query(
        `update public.postulaciones set cv_texto = $2
          where lower(correo) = lower($1) and (cv_texto is null or btrim(cv_texto) = '')`,
        [fila.correo, texto],
      );
      cvs += 1;
      console.log(`CV ${cvs}/${procesos.length}: ${fila.nombre} — ${fila.cargo}`);
    }

    if (CON_INFORMES && fila.estado === 'Finalizada' && !yaTiene.has(`${fila.id}:informe`)) {
      await api(`/api/m365/solicitudes/${fila.id}/generar-informe`, { method: 'POST' });
      informes += 1;
      console.log(`Informe ${informes}: ${fila.nombre}`);
    }
  }

  const { rows: pendientes } = await db.query(`
    select id, nombre, correo, telefono, cargo, familia, to_char(creado_en, 'YYYY-MM') as periodo
      from public.postulaciones
     where estado in ('Pendiente', 'Rechazada') and cv_url is null
     order by creado_en, id`);

  if (pendientes.length) {
    if (!process.env.AZURE_TENANT_ID || !process.env.AZURE_CLIENT_ID || !process.env.AZURE_CLIENT_SECRET) {
      throw new Error('Faltan credenciales de Azure para subir los CV pendientes a SharePoint');
    }
    const accessToken = await tokenGraph();
    const { rows: workspace } = await db.query('select drive_id from public.workspace_m365 where id = 1');
    if (!workspace[0]) throw new Error('workspace_m365 no está configurado');
    const driveId = workspace[0].drive_id;
    let subidos = 0;
    for (const fila of pendientes) {
      const { pdf, texto } = curriculo({
        nombre: fila.nombre,
        cargo: fila.cargo,
        familia: fila.familia,
        correo: fila.correo,
        telefono: fila.telefono,
        fecha: fila.periodo,
        n: subidos + 1,
      });
      const folderId = await asegurarCarpeta(accessToken, driveId, ['Postulaciones pendientes', fila.periodo]);
      const nombre = `CV - ${fila.nombre} - ${randomUUID().slice(0, 8)}.pdf`;
      const item = await grafo(accessToken, `/drives/${driveId}/items/${folderId}:/${encodeURIComponent(nombre)}:/content`, {
        method: 'PUT',
        headers: { 'content-type': 'application/pdf' },
        body: pdf,
      });
      await db.query(
        `update public.postulaciones
            set cv_url = $2, cv_nombre = $3, cv_mime = 'application/pdf', cv_bytes = $4, cv_item_id = $5,
                cv_texto = $6
          where id = $1`,
        [fila.id, item.webUrl, nombre, pdf.length, item.id, texto],
      );
      subidos += 1;
      console.log(`CV pendiente ${subidos}/${pendientes.length}: ${fila.nombre}`);
    }
  }

  console.log(`Listo: ${cvs} CV en procesos, ${informes} informes y ${pendientes.length} CV en postulaciones pendientes.`);
} finally {
  await db.end();
}
