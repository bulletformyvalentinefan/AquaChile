// Adaptador de los resultados de herramientas del agente a vistas tipadas.
// El backend entrega `Record<string, unknown>`: aquí se valida la forma y se
// devuelve null cuando no coincide, para que la UI nunca renderice basura.

function objeto(valor: unknown): Record<string, unknown> | null {
  return typeof valor === 'object' && valor !== null && !Array.isArray(valor)
    ? (valor as Record<string, unknown>)
    : null;
}

function objetos(valor: unknown): Record<string, unknown>[] {
  return Array.isArray(valor)
    ? valor.map(objeto).filter((v): v is Record<string, unknown> => v !== null)
    : [];
}

function texto(valor: unknown): string {
  return typeof valor === 'string' ? valor : '';
}

function textoNulo(valor: unknown): string | null {
  return typeof valor === 'string' && valor.trim() !== '' ? valor : null;
}

function numero(valor: unknown): number {
  return typeof valor === 'number' && Number.isFinite(valor) ? valor : 0;
}

function numeroNulo(valor: unknown): number | null {
  return typeof valor === 'number' && Number.isFinite(valor) ? valor : null;
}

function booleano(valor: unknown): boolean {
  return valor === true;
}

function total(valor: unknown, respaldo: number): number {
  return typeof valor === 'number' && Number.isFinite(valor) ? valor : respaldo;
}

// --- Ficha (ver_ficha) ---

export interface CandidatoFicha {
  id: string;
  nombre: string;
  correo: string;
  telefono: string;
  cargo: string;
  familia: string;
}

export interface SolicitudFicha {
  id: string;
  cargo: string;
  familia: string;
  estado: string;
  etapaPlanner: string;
  responsable: string | null;
  fechaEntrevista: string | null;
  horaEntrevista: string | null;
  joinWebUrl: string | null;
  carpeta: string | null;
  plannerTaskId: string | null;
  transcriptStatus: string;
  informeIaEstado: string;
}

export interface EvaluacionFicha {
  id: string;
  solicitudId: string;
  fecha: string;
  resultado: string | null;
  estado: string;
  observaciones: string;
}

export interface DocumentoFicha {
  tipo: string;
  nombre: string;
  url: string | null;
}

export interface FichaAsistente {
  candidato: CandidatoFicha;
  solicitudes: SolicitudFicha[];
  evaluaciones: EvaluacionFicha[];
  documentos: DocumentoFicha[];
  proximaAccion: string;
}

function leerDocumento(valor: Record<string, unknown>): DocumentoFicha {
  return {
    tipo: texto(valor.tipo),
    nombre: texto(valor.nombre),
    url: textoNulo(valor.url),
  };
}

export function leerFicha(valor: unknown): FichaAsistente | null {
  const raiz = objeto(valor);
  if (!raiz) return null;
  const candidato = objeto(raiz.candidato);
  if (!candidato) return null;

  return {
    candidato: {
      id: texto(candidato.id),
      nombre: texto(candidato.nombre),
      correo: texto(candidato.correo),
      telefono: texto(candidato.telefono),
      cargo: texto(candidato.cargo),
      familia: texto(candidato.familia),
    },
    solicitudes: objetos(raiz.solicitudes).map((s) => ({
      id: texto(s.id),
      cargo: texto(s.cargo),
      familia: texto(s.familia),
      estado: texto(s.estado),
      etapaPlanner: texto(s.etapaPlanner),
      responsable: textoNulo(s.responsable),
      fechaEntrevista: textoNulo(s.fechaEntrevista),
      horaEntrevista: textoNulo(s.horaEntrevista),
      joinWebUrl: textoNulo(s.joinWebUrl),
      carpeta: textoNulo(s.carpeta),
      plannerTaskId: textoNulo(s.plannerTaskId),
      transcriptStatus: texto(s.transcriptStatus),
      informeIaEstado: texto(s.informeIaEstado),
    })),
    evaluaciones: objetos(raiz.evaluaciones).map((e) => ({
      id: texto(e.id),
      solicitudId: texto(e.solicitudId),
      fecha: texto(e.fecha),
      resultado: textoNulo(e.resultado),
      estado: texto(e.estado),
      observaciones: texto(e.observaciones),
    })),
    documentos: objetos(raiz.documentos).map(leerDocumento),
    proximaAccion: texto(raiz.proximaAccion),
  };
}

// --- Postulaciones (listar_postulaciones) ---

export interface PostulacionAsistente {
  id: string;
  nombre: string;
  correo: string;
  telefono: string;
  cargo: string;
  familia: string;
  estado: string;
  mensaje: string;
  cvNombre: string | null;
  cvUrl: string | null;
  creadoEn: string;
}

export interface PostulacionesAsistente {
  total: number;
  postulaciones: PostulacionAsistente[];
}

export function leerPostulaciones(valor: unknown): PostulacionesAsistente | null {
  const raiz = objeto(valor);
  if (!raiz || !Array.isArray(raiz.postulaciones)) return null;

  const postulaciones = objetos(raiz.postulaciones).map((p) => ({
    id: texto(p.id),
    nombre: texto(p.nombre),
    correo: texto(p.correo),
    telefono: texto(p.telefono),
    cargo: texto(p.cargo),
    familia: texto(p.familia),
    estado: texto(p.estado),
    mensaje: texto(p.mensaje),
    cvNombre: textoNulo(p.cvNombre),
    cvUrl: textoNulo(p.cvUrl),
    creadoEn: texto(p.creadoEn),
  }));

  return { total: total(raiz.total, postulaciones.length), postulaciones };
}

// --- Carpeta (ver_carpeta) ---

export interface ArchivoCarpeta {
  nombre: string;
  esCarpeta: boolean;
  url: string | null;
  tamano: number | null;
}

export interface CarpetaAsistente {
  ruta: string;
  url: string | null;
  archivos: ArchivoCarpeta[];
  documentos: DocumentoFicha[];
}

export function leerCarpeta(valor: unknown): CarpetaAsistente | null {
  const raiz = objeto(valor);
  if (!raiz || !Array.isArray(raiz.archivos) || !Array.isArray(raiz.documentos)) return null;

  return {
    ruta: texto(raiz.ruta),
    url: textoNulo(raiz.url),
    archivos: objetos(raiz.archivos).map((a) => ({
      nombre: texto(a.nombre),
      esCarpeta: booleano(a.esCarpeta),
      url: textoNulo(a.url),
      tamano: numeroNulo(a.tamano),
    })),
    documentos: objetos(raiz.documentos).map(leerDocumento),
  };
}

// --- Búsqueda de personas (buscar_persona) ---

export interface PersonaEncontrada {
  candidatoId: string;
  nombre: string;
  correo: string;
  cargo: string;
  familia: string;
  solicitudId: string | null;
  estado: string | null;
  etapaPlanner: string | null;
}

export interface BusquedaPersonaAsistente {
  total: number;
  resultados: PersonaEncontrada[];
}

export function leerBusquedaPersona(valor: unknown): BusquedaPersonaAsistente | null {
  const raiz = objeto(valor);
  if (!raiz || !Array.isArray(raiz.resultados)) return null;

  const resultados = objetos(raiz.resultados).map((r) => ({
    candidatoId: texto(r.candidatoId),
    nombre: texto(r.nombre),
    correo: texto(r.correo),
    cargo: texto(r.cargo),
    familia: texto(r.familia),
    solicitudId: textoNulo(r.solicitudId),
    estado: textoNulo(r.estado),
    etapaPlanner: textoNulo(r.etapaPlanner),
  }));

  return { total: total(raiz.total, resultados.length), resultados };
}

// --- Correos (ver_correos) ---

export interface CorreoAsistente {
  destinatario: string;
  plantilla: string;
  estado: string;
  entregaEstado: string | null;
  ultimoError: string | null;
  creadoEn: string;
}

export interface CorreosAsistente {
  mensajes: CorreoAsistente[];
}

export function leerCorreos(valor: unknown): CorreosAsistente | null {
  const raiz = objeto(valor);
  if (!raiz || !Array.isArray(raiz.mensajes)) return null;

  return {
    mensajes: objetos(raiz.mensajes).map((m) => ({
      destinatario: texto(m.destinatario),
      plantilla: texto(m.plantilla),
      estado: texto(m.estado),
      entregaEstado: textoNulo(m.entregaEstado),
      ultimoError: textoNulo(m.ultimoError),
      creadoEn: texto(m.creadoEn),
    })),
  };
}

// --- Planner (ver_planner) ---

export interface ColumnaPlanner {
  id: string;
  nombre: string;
}

export interface TareaPlannerAsistente {
  id: string;
  titulo: string;
  bucketId: string;
  bucketNombre: string;
  porcentaje: number;
  inicio: string | null;
  vencimiento: string | null;
  creado: string;
  url: string | null;
  solicitudId: string | null;
  candidatoNombre: string;
  cargo: string;
  familia: string;
  estado: string;
  etapaPlanner: string;
  fechaEntrevista: string | null;
  horaEntrevista: string | null;
  joinWebUrl: string | null;
  responsableId: string | null;
  responsableNombre: string | null;
}

export interface PlannerAsistente {
  buckets: ColumnaPlanner[];
  tareas: TareaPlannerAsistente[];
}

export function leerPlanner(valor: unknown): PlannerAsistente | null {
  const raiz = objeto(valor);
  if (!raiz || !Array.isArray(raiz.buckets) || !Array.isArray(raiz.tareas)) return null;

  return {
    buckets: objetos(raiz.buckets).map((b) => ({
      id: texto(b.id),
      nombre: texto(b.nombre),
    })),
    tareas: objetos(raiz.tareas).map((t) => ({
      id: texto(t.id),
      titulo: texto(t.titulo),
      bucketId: texto(t.bucketId),
      bucketNombre: texto(t.bucketNombre),
      porcentaje: numero(t.porcentaje),
      inicio: textoNulo(t.inicio),
      vencimiento: textoNulo(t.vencimiento),
      creado: texto(t.creado),
      url: textoNulo(t.url),
      solicitudId: textoNulo(t.solicitudId),
      candidatoNombre: texto(t.candidatoNombre),
      cargo: texto(t.cargo),
      familia: texto(t.familia),
      estado: texto(t.estado),
      etapaPlanner: texto(t.etapaPlanner),
      fechaEntrevista: textoNulo(t.fechaEntrevista),
      horaEntrevista: textoNulo(t.horaEntrevista),
      joinWebUrl: textoNulo(t.joinWebUrl),
      responsableId: textoNulo(t.responsableId),
      responsableNombre: textoNulo(t.responsableNombre),
    })),
  };
}

// --- Estadísticas (ver_estadisticas) ---

export interface IndicadoresGlobalesAsistente {
  totalCandidatos: number;
  pendientes: number;
  enProceso: number;
  finalizadas: number;
  postulacionesPendientes: number;
  sinResponsable: number;
}

export interface IndicadoresAsignadoAsistente {
  asignadas: number;
  enProceso: number;
  entrevistasSemana: number;
  evaluacionesCompletadas: number;
}

export interface RequisicionAsistente {
  id: string;
  codigo: string;
  titulo: string;
  cargo: string;
  estado: string;
  creadoEn: string;
}

export interface RequisicionesAsistente {
  total: number;
  enRevision: number;
  publicadas: number;
  cerradas: number;
  items: RequisicionAsistente[];
}

export type EstadisticasAsistente =
  | { alcance: 'global'; indicadores: IndicadoresGlobalesAsistente }
  | { alcance: 'asignado'; indicadores: IndicadoresAsignadoAsistente }
  | {
      alcance: 'jefatura';
      indicadores: Omit<IndicadoresGlobalesAsistente, 'postulacionesPendientes' | 'sinResponsable'>;
      requisiciones: RequisicionesAsistente;
    };

export function leerEstadisticas(valor: unknown): EstadisticasAsistente | null {
  const raiz = objeto(valor);
  const panel = raiz ? objeto(raiz.panel) : null;
  const indicadores = panel ? objeto(panel.indicadores) : null;
  if (!panel || !indicadores) return null;

  const alcance = texto(panel.alcance);

  if (alcance === 'asignado') {
    return {
      alcance,
      indicadores: {
        asignadas: numero(indicadores.asignadas),
        enProceso: numero(indicadores.enProceso),
        entrevistasSemana: numero(indicadores.entrevistasSemana),
        evaluacionesCompletadas: numero(indicadores.evaluacionesCompletadas),
      },
    };
  }

  const base = {
    totalCandidatos: numero(indicadores.totalCandidatos),
    pendientes: numero(indicadores.pendientes),
    enProceso: numero(indicadores.enProceso),
    finalizadas: numero(indicadores.finalizadas),
  };

  if (alcance === 'global') {
    return {
      alcance,
      indicadores: {
        ...base,
        postulacionesPendientes: numero(indicadores.postulacionesPendientes),
        sinResponsable: numero(indicadores.sinResponsable),
      },
    };
  }

  if (alcance === 'jefatura') {
    const requisiciones = objeto(panel.requisiciones) ?? {};
    return {
      alcance,
      indicadores: base,
      requisiciones: {
        total: numero(requisiciones.total),
        enRevision: numero(requisiciones.enRevision),
        publicadas: numero(requisiciones.publicadas),
        cerradas: numero(requisiciones.cerradas),
        items: objetos(requisiciones.items).map((r) => ({
          id: texto(r.id),
          codigo: texto(r.codigo),
          titulo: texto(r.titulo),
          cargo: texto(r.cargo),
          estado: texto(r.estado),
          creadoEn: texto(r.creadoEn),
        })),
      },
    };
  }

  return null;
}
