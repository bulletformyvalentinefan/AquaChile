// Invitaciones .ics (RFC 5545). Brevo entrega el archivo como adjunto y Gmail
// lo muestra como invitación con Sí / Quizás / No.
export type MetodoIcs = 'REQUEST' | 'CANCEL';

// shortcut: dominio fijo en UID y ORGANIZER; cámbialo si cambia el dominio de correo.
const DOMINIO = 'aquachile.plop.blog';
const ORGANIZADOR = `entrevistas@${DOMINIO}`;

export function uidEntrevista(solicitudId: string): string {
  return `entrevista-${solicitudId}@${DOMINIO}`;
}

function dosDigitos(valor: number): string {
  return String(valor).padStart(2, '0');
}

// Fecha local (America/Santiago) como instante UTC. Dos pasadas resuelven el
// cambio de horario de verano.
function fechaEnZona(instante: Date, zona: string): number {
  const partes = new Intl.DateTimeFormat('en-CA', {
    timeZone: zona,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).formatToParts(instante);
  const valor = Object.fromEntries(partes.filter((p) => p.type !== 'literal').map((p) => [p.type, p.value]));
  return Date.UTC(
    Number(valor.year),
    Number(valor.month) - 1,
    Number(valor.day),
    Number(valor.hour) % 24,
    Number(valor.minute),
    Number(valor.second),
  );
}

export function fechaUtc(fecha: string, hora: string, zona = 'America/Santiago'): Date {
  const [anio, mes, dia] = fecha.split('-').map(Number);
  const [horas, minutos] = hora.split(':').map(Number);
  const local = Date.UTC(anio, mes - 1, dia, horas, minutos);
  let utc = local;
  for (let i = 0; i < 2; i += 1) {
    utc = local - (fechaEnZona(new Date(utc), zona) - utc);
  }
  return new Date(utc);
}

function formatoIcs(instante: Date): string {
  return [
    instante.getUTCFullYear(),
    dosDigitos(instante.getUTCMonth() + 1),
    dosDigitos(instante.getUTCDate()),
  ].join('') + `T${dosDigitos(instante.getUTCHours())}${dosDigitos(instante.getUTCMinutes())}${dosDigitos(instante.getUTCSeconds())}Z`;
}

function escapar(texto: string): string {
  return texto
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
    .replace(/\r?\n/g, '\\n');
}

export interface EntrevistaIcs {
  solicitudId: string;
  secuencia: number;
  fecha: string; // YYYY-MM-DD
  hora: string; // HH:mm
  resumen: string;
  descripcion: string;
  asistente: string;
  ubicacion?: string | null;
  // Buzón real que recibe los RSVP; por defecto el alias del dominio.
  organizador?: string;
  metodo?: MetodoIcs;
  ahora?: Date;
}

export function construirICS(datos: EntrevistaIcs): string {
  const metodo = datos.metodo ?? 'REQUEST';
  const inicio = fechaUtc(datos.fecha, datos.hora);
  const fin = new Date(inicio.getTime() + 60 * 60_000);
  const lineas = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//AquaChile//Reclutamiento//ES',
    'CALSCALE:GREGORIAN',
    `METHOD:${metodo}`,
    'BEGIN:VEVENT',
    `UID:${uidEntrevista(datos.solicitudId)}`,
    `DTSTAMP:${formatoIcs(datos.ahora ?? new Date())}`,
    `DTSTART:${formatoIcs(inicio)}`,
    `DTEND:${formatoIcs(fin)}`,
    `SEQUENCE:${datos.secuencia}`,
    `SUMMARY:${escapar(datos.resumen)}`,
    `DESCRIPTION:${escapar(datos.descripcion)}`,
    ...(datos.ubicacion ? [`LOCATION:${escapar(datos.ubicacion)}`] : []),
    `ORGANIZER;CN=Reclutamiento AquaChile:mailto:${datos.organizador || ORGANIZADOR}`,
    `ATTENDEE;RSVP=TRUE;ROLE=REQ-PARTICIPANT;PARTSTAT=NEEDS-ACTION:mailto:${datos.asistente}`,
    `STATUS:${metodo === 'CANCEL' ? 'CANCELLED' : 'CONFIRMED'}`,
    ...(metodo === 'CANCEL'
      ? []
      : ['BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:Recordatorio de entrevista', 'TRIGGER:-PT30M', 'END:VALARM']),
    'END:VEVENT',
    'END:VCALENDAR',
    '',
  ];
  return lineas.join('\r\n');
}
