// Ruta única de la carpeta de una solicitud en SharePoint:
// Evaluador / Año / Mes / Candidato - Cargo.
export interface SolicitudCarpeta {
  candidatoNombre: string;
  cargo: string;
  fechaSolicitud: string | null;
  responsableNombre?: string | null;
}

function limpiar(valor: string): string {
  return valor.replace(/[\\/:*?"<>|\u0000-\u001f]/g, ' ').replace(/\s+/g, ' ').trim();
}

export function rutaCarpeta(solicitud: SolicitudCarpeta): string[] {
  const fecha = solicitud.fechaSolicitud ?? new Date().toISOString().slice(0, 10);
  const [anio, mes] = fecha.split('-');
  const evaluador = limpiar(solicitud.responsableNombre ?? 'Sin asignar');
  const nombre = limpiar(`${solicitud.candidatoNombre} - ${solicitud.cargo}`);
  // shortcut: dos procesos del mismo candidato y cargo en el mismo mes
  // reutilizan la misma carpeta; añadir un sufijo de solicitud cuando se
  // confirme que no rompe la reconciliación de carpetas existentes.
  return [evaluador, anio, mes, nombre];
}
