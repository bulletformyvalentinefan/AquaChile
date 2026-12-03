// Estado temporal de una entrevista. La fecha/hora se interpreta en Chile y
// el fin real que reporta Teams manda sobre el horario programado.
export type EstadoReunion = 'sin' | 'programada' | 'en_curso' | 'finalizada' | 'vencida' | 'no_realizada';

export interface DatosReunion {
  fechaEntrevista: string | null;
  horaEntrevista: string | null;
  reunionFinEn?: string | null;
  resultadoProceso?: string | null;
}

export function ahoraChile(): { fecha: string; hora: string } {
  const fecha = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Santiago' }).format(new Date());
  const hora = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'America/Santiago',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(new Date());
  return { fecha, hora };
}

export function sumarHora(fecha: string, hora: string, minutos: number): { fecha: string; hora: string } {
  const [h, m] = hora.split(':').map(Number);
  const total = h * 60 + m + minutos;
  const dia = Math.floor(total / 1440);
  const resto = ((total % 1440) + 1440) % 1440;
  const base = new Date(`${fecha}T00:00:00Z`);
  base.setUTCDate(base.getUTCDate() + dia);
  return {
    fecha: base.toISOString().slice(0, 10),
    hora: `${String(Math.floor(resto / 60)).padStart(2, '0')}:${String(resto % 60).padStart(2, '0')}`,
  };
}

export function estadoReunion(s: DatosReunion): EstadoReunion {
  if (!s.fechaEntrevista || !s.horaEntrevista) return 'sin';
  // La etapa del proceso no demuestra que la reunión haya ocurrido: solo el
  // fin real que reporta Teams (o el horario ya transcurrido) lo hace.
  if (s.reunionFinEn) return 'finalizada';
  const ahora = ahoraChile();
  // Si el proceso se cerró antes de la fecha, la reunión no se realizó.
  if (s.resultadoProceso && s.fechaEntrevista > ahora.fecha) return 'no_realizada';
  const fin = sumarHora(s.fechaEntrevista, s.horaEntrevista, 60);
  if (ahora.fecha < s.fechaEntrevista) return 'programada';
  if (ahora.fecha === s.fechaEntrevista && ahora.hora < s.horaEntrevista) return 'programada';
  if (ahora.fecha === s.fechaEntrevista && ahora.hora < fin.hora) return 'en_curso';
  return 'vencida';
}

export function puedeEntrarReunion(s: DatosReunion, joinWebUrl: string | null | undefined): boolean {
  const estado = estadoReunion(s);
  return Boolean(joinWebUrl) && (estado === 'programada' || estado === 'en_curso');
}
