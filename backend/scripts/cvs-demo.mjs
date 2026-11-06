// Genera currículums PDF de demostración y los carga en las carpetas.
// Uso: cd backend && node scripts/cvs-demo.mjs
// Requiere DATABASE_URL en backend/.env (misma conexión que usa el backend).
import 'dotenv/config';
import { existsSync, readFileSync } from 'node:fs';
import pg from 'pg';

const MAX_LINEAS = 92;

// Mismo TLS que el backend: certificado raíz de Supabase y sin `sslmode` duplicado.
const rutaCa = new URL('../certs/supabase-ca-2021.crt', import.meta.url);
const ca = existsSync(rutaCa) ? readFileSync(rutaCa, 'utf8') : null;

// Área de trabajo y estudios según la familia del cargo.
const PERFILES = {
  'Operativo': {
    area: 'operaciones de planta y turnos rotativos',
    empresa: 'Planta de proceso Puerto Montt',
    estudios: 'Enseñanza media completa',
    curso: 'Curso de manipulación de alimentos y seguridad industrial',
    habilidades: ['Trabajo en turnos', 'Seguridad industrial', 'Manejo de maquinaria', 'Trabajo en equipo'],
  },
  'Operativo calificado': {
    area: 'operación de equipos y grúas horquilla',
    empresa: 'Centro de cultivo y logística',
    estudios: 'Técnico en operaciones portuarias',
    curso: 'Licencia de operador de grúa horquilla',
    habilidades: ['Operación de grúa', 'Carga y descarga', 'Prevención de riesgos', 'Puntualidad'],
  },
  'Administrativo': {
    area: 'administración, compras y control documental',
    empresa: 'Oficina administrativa Puerto Montt',
    estudios: 'Técnico en administración de empresas',
    curso: 'Excel avanzado y gestión documental',
    habilidades: ['Excel avanzado', 'Redacción de documentos', 'Atención de proveedores', 'Orden y método'],
  },
  'Técnico B C': {
    area: 'mantención preventiva y correctiva',
    empresa: 'Planta de proceso y salmones',
    estudios: 'Técnico en mecánica industrial',
    curso: 'Certificación en soldadura y trabajos en altura',
    habilidades: ['Mantención preventiva', 'Lectura de planos', 'Trabajo en altura', 'Diagnóstico de fallas'],
  },
  'Técnico A': {
    area: 'mantención eléctrica y automatización',
    empresa: 'Planta de proceso y cámaras de frío',
    estudios: 'Técnico en electricidad industrial',
    curso: 'Certificación SEC clase D',
    habilidades: ['Electricidad industrial', 'Automatización', 'Tableros eléctricos', 'Normativa SEC'],
  },
  'Profesional B': {
    area: 'prevención de riesgos y cumplimiento normativo',
    empresa: 'Operaciones acuícolas',
    estudios: 'Ingeniería en prevención de riesgos',
    curso: 'Diplomado en seguridad y salud ocupacional',
    habilidades: ['Auditorías', 'Normativa laboral', 'Capacitación', 'Gestión de incidentes'],
  },
  'Profesional B C': {
    area: 'procesos productivos y mejora continua',
    empresa: 'Gerencia de operaciones',
    estudios: 'Ingeniería civil industrial',
    curso: 'Diplomado en gestión de procesos',
    habilidades: ['Mejora continua', 'Indicadores', 'Análisis de datos', 'Gestión de proyectos'],
  },
  'Profesional A': {
    area: 'calidad, laboratorio y control de procesos',
    empresa: 'Laboratorio y aseguramiento de calidad',
    estudios: 'Título profesional universitario',
    curso: 'Diplomado en sistemas de gestión de calidad',
    habilidades: ['Control de calidad', 'Normas ISO', 'Análisis de laboratorio', 'Reportes técnicos'],
  },
  'Supervisor A': {
    area: 'supervisión de turnos y equipos de trabajo',
    empresa: 'Turno de proceso',
    estudios: 'Técnico o Ingeniería en producción',
    curso: 'Curso de liderazgo y gestión de equipos',
    habilidades: ['Liderazgo', 'Planificación de turnos', 'Seguridad', 'Resolución de conflictos'],
  },
  'Jefatura': {
    area: 'jefatura de producción y logística',
    empresa: 'Gerencia de producción',
    estudios: 'Ingeniería civil industrial o carrera afín',
    curso: 'Diplomado en gestión de operaciones',
    habilidades: ['Gestión de equipos', 'Presupuesto', 'Planificación', 'Mejora continua'],
  },
};

// Perfil por cargo: el CV debe hablar del puesto real, no solo de la familia.
const PERFILES_CARGO = {
  'Operador de planta': {
    area: 'operación de planta y turnos rotativos',
    empresa: 'Planta de proceso Puerto Montt',
    estudios: 'Enseñanza media completa',
    curso: 'Curso de manipulación de alimentos y seguridad industrial',
    habilidades: ['Trabajo en turnos', 'Seguridad industrial', 'Manejo de maquinaria', 'Trabajo en equipo'],
  },
  'Técnico de mantención': {
    area: 'mantención preventiva y correctiva de equipos',
    empresa: 'Planta de proceso y salmones',
    estudios: 'Técnico en mecánica industrial',
    curso: 'Certificación en soldadura y trabajos en altura',
    habilidades: ['Mantención preventiva', 'Lectura de planos', 'Trabajo en altura', 'Diagnóstico de fallas'],
  },
  'Asistente administrativo': {
    area: 'administración, compras y control documental',
    empresa: 'Oficina administrativa Puerto Montt',
    estudios: 'Técnico en administración de empresas',
    curso: 'Excel avanzado y gestión documental',
    habilidades: ['Excel avanzado', 'Redacción de documentos', 'Atención de proveedores', 'Orden y método'],
  },
  'Ingeniero de procesos': {
    area: 'procesos productivos y mejora continua',
    empresa: 'Gerencia de operaciones',
    estudios: 'Ingeniería civil industrial',
    curso: 'Diplomado en gestión de procesos',
    habilidades: ['Mejora continua', 'Indicadores', 'Análisis de datos', 'Gestión de proyectos'],
  },
  'Supervisor de turno': {
    area: 'supervisión de turnos y equipos de trabajo',
    empresa: 'Turno de proceso',
    estudios: 'Técnico o Ingeniería en producción',
    curso: 'Curso de liderazgo y gestión de equipos',
    habilidades: ['Liderazgo', 'Planificación de turnos', 'Seguridad', 'Resolución de conflictos'],
  },
  'Analista de calidad': {
    area: 'calidad, laboratorio y control de procesos',
    empresa: 'Laboratorio y aseguramiento de calidad',
    estudios: 'Título profesional universitario',
    curso: 'Diplomado en sistemas de gestión de calidad',
    habilidades: ['Control de calidad', 'Normas ISO', 'Análisis de laboratorio', 'Reportes técnicos'],
  },
  'Jefe de producción': {
    area: 'jefatura de producción y planificación',
    empresa: 'Gerencia de producción',
    estudios: 'Ingeniería civil industrial o carrera afín',
    curso: 'Diplomado en gestión de operaciones',
    habilidades: ['Gestión de equipos', 'Planificación', 'Presupuesto', 'Mejora continua'],
  },
  'Prevención de riesgos': {
    area: 'prevención de riesgos y cumplimiento normativo',
    empresa: 'Operaciones acuícolas',
    estudios: 'Ingeniería en prevención de riesgos',
    curso: 'Diplomado en seguridad y salud ocupacional',
    habilidades: ['Auditorías', 'Normativa laboral', 'Capacitación', 'Gestión de incidentes'],
  },
  'Maestro electricista': {
    area: 'electricidad industrial y mantención eléctrica',
    empresa: 'Planta de proceso y cámaras de frío',
    estudios: 'Técnico en electricidad industrial',
    curso: 'Certificación SEC clase D',
    habilidades: ['Electricidad industrial', 'Tableros eléctricos', 'Automatización', 'Normativa SEC'],
  },
  'Contador general': {
    area: 'contabilidad general, tributación y finanzas',
    empresa: 'Gerencia de administración y finanzas',
    estudios: 'Contador auditor',
    curso: 'Diplomado en tributación y normativa contable',
    habilidades: ['Contabilidad general', 'Declaraciones de impuestos', 'Conciliaciones bancarias', 'ERP y Excel avanzado'],
  },
  'Operador de grúa': {
    area: 'operación de grúas y movimiento de carga',
    empresa: 'Centro de cultivo y logística',
    estudios: 'Técnico en operaciones portuarias',
    curso: 'Licencia de operador de grúa horquilla',
    habilidades: ['Operación de grúa', 'Carga y descarga', 'Prevención de riesgos', 'Puntualidad'],
  },
  'Técnico en acuicultura': {
    area: 'cultivo y manejo de salmones',
    empresa: 'Centros de cultivo',
    estudios: 'Técnico en acuicultura',
    curso: 'Curso de bienestar animal y buceo básico',
    habilidades: ['Manejo de peces', 'Bioseguridad', 'Registro de datos', 'Trabajo en turnos'],
  },
  'Biólogo marino': {
    area: 'biología marina y cultivo de salmónidos',
    empresa: 'Área de cultivo y medioambiente',
    estudios: 'Biología marina',
    curso: 'Diplomado en acuicultura sostenible',
    habilidades: ['Monitoreo ambiental', 'Análisis de datos', 'Muestreo', 'Informes técnicos'],
  },
  'Encargado de bodega': {
    area: 'bodega, inventario y logística',
    empresa: 'Centro de distribución',
    estudios: 'Técnico en logística',
    curso: 'Curso de manejo de inventarios y WMS',
    habilidades: ['Control de inventario', 'Recepción de mercadería', 'Orden y limpieza', 'Uso de montacargas'],
  },
  'Analista de RRHH': {
    area: 'administración de personas y remuneraciones',
    empresa: 'Gerencia de personas',
    estudios: 'Psicología o Ingeniería en administración',
    curso: 'Diplomado en gestión de personas',
    habilidades: ['Reclutamiento', 'Remuneraciones', 'Legislación laboral', 'Excel avanzado'],
  },
  'Mecánico industrial': {
    area: 'mantención mecánica de equipos industriales',
    empresa: 'Planta de proceso',
    estudios: 'Técnico en mecánica industrial',
    curso: 'Certificación en soldadura',
    habilidades: ['Mantención mecánica', 'Lectura de planos', 'Herramientas industriales', 'Diagnóstico de fallas'],
  },
  'Electricista de turno': {
    area: 'mantención eléctrica en turnos',
    empresa: 'Planta de proceso y cámaras de frío',
    estudios: 'Técnico en electricidad',
    curso: 'Certificación SEC clase D',
    habilidades: ['Electricidad industrial', 'Turnos rotativos', 'Tableros eléctricos', 'Seguridad eléctrica'],
  },
  'Nutricionista': {
    area: 'nutrición y alimentación institucional',
    empresa: 'Servicios de alimentación',
    estudios: 'Nutrición y dietética',
    curso: 'Diplomado en alimentación saludable',
    habilidades: ['Evaluación nutricional', 'Educación alimentaria', 'Normativa sanitaria', 'Atención de personas'],
  },
  'Médico veterinario': {
    area: 'salud y bienestar animal',
    empresa: 'Área de salud animal',
    estudios: 'Medicina veterinaria',
    curso: 'Diplomado en sanidad acuícola',
    habilidades: ['Diagnóstico clínico', 'Bioseguridad', 'Bienestar animal', 'Registro sanitario'],
  },
  'Jefe de logística': {
    area: 'logística y cadena de suministro',
    empresa: 'Gerencia de operaciones',
    estudios: 'Ingeniería en logística o carrera afín',
    curso: 'Diplomado en gestión de cadena de suministro',
    habilidades: ['Gestión de inventario', 'Transporte', 'Negociación con proveedores', 'Planificación'],
  },
};

const EMPRESAS = [
  'AquaChile S.A.',
  'Salmones del Sur',
  'Cultivos Marinos Chiloé',
  'Alimentos del Pacífico',
  'Servicios Industriales Austral',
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
  const perfil = PERFILES_CARGO[cargo] ?? PERFILES[familia] ?? PERFILES.Operativo;
  const anios = 3 + (n % 8);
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
  agregar(`Disponibilidad inmediata  |  Puerto Montt, Chile`, 9, false, 22);

  seccion('Resumen Profesional');
  parrafo(`Profesional con ${anios} años de experiencia en ${perfil.area}. Orientado a resultados, al trabajo en equipo y al cumplimiento de los estándares de la empresa.`);

  seccion('Experiencia Laboral');
  agregar(`${empresa1} - ${cargo}`, 9.5, true, 12);
  agregar(`${ingreso} - 2026  |  ${perfil.empresa}`, 8.5, false, 12);
  parrafo('Responsable de las tareas propias del cargo, planificación diaria, registro de actividades y coordinación con el equipo de trabajo.');
  parrafo(`Logros: mejoras en los procesos de ${perfil.area} y apoyo en la capacitación de nuevos integrantes.`);
  y -= 2;
  agregar(`${empresa2} - ${cargo}`, 9.5, true, 12);
  agregar(`${ingreso - 3} - ${ingreso}`, 8.5, false, 12);
  parrafo('Ejecución de labores operativas, control de equipos y apoyo en la planificación diaria del área.');

  seccion('Formación');
  agregar(perfil.estudios, 9.5, true, 12);
  agregar(perfil.curso, 9, false, 12);

  seccion('Competencias');
  parrafo(perfil.habilidades.join('  |  '));

  seccion('Referencias');
  parrafo('Disponibles a solicitud. Documento generado con datos ficticios para la demostración del sistema.');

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
      'Documento de demostración con datos ficticios.',
    ].join('\n'),
  };
}

const { DATABASE_URL } = process.env;
if (!DATABASE_URL) {
  console.error('Falta DATABASE_URL. Ejecuta desde backend/ con su .env cargado.');
  process.exit(1);
}

const url = new URL(DATABASE_URL);
url.searchParams.delete('sslmode');

const cliente = new pg.Client({
  connectionString: url.toString(),
  ssl: ca ? { ca, rejectUnauthorized: true } : { rejectUnauthorized: false },
});
await cliente.connect();

try {
  const { rows } = await cliente.query(`
    select d.id,
           c.nombre,
           c.cargo,
           c.correo,
           c.telefono,
           c.familia,
           to_char(s.fecha_solicitud, 'YYYY-MM-DD') as fecha,
           row_number() over (order by c.nombre) as n
      from public.documentos d
      join public.solicitudes s on s.id = d.solicitud_id
      join public.candidatos c on c.id = s.candidato_id
     where d.tipo = 'cv'
     order by c.nombre
  `);

  for (const fila of rows) {
    const { pdf, texto } = curriculo({ ...fila, n: Number(fila.n) });
    await cliente.query(
      `update public.documentos
          set contenido = $1, bytes = $2, mime = 'application/pdf',
              nombre_original = $3, texto_extraido = $4
        where id = $5`,
      [pdf, pdf.length, `CV - ${fila.nombre}.pdf`, texto, fila.id],
    );
  }

  console.log(`Currículums actualizados: ${rows.length}`);
} finally {
  await cliente.end();
}
