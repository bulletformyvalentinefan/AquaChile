// Reglas de la integración M365: configuración, lecturas y sincronización.
import { HttpError, noEncontrado } from '../../errores.js';
import * as XLSX from 'xlsx';
import ExcelJS from 'exceljs';
import { Document, HeadingLevel, Packer, Paragraph, TextRun } from 'docx';
import {
  normalizarRuta,
  rangoReuniones,
  type ClienteM365,
  type DatosWorkspaceM365,
  type ItemDrive,
  type WorkspaceM365,
} from './m365.model.js';
import { rutaCarpeta } from './carpetas.js';
import { PREGUNTAS_POR_FAMILIA } from './familias-preguntas.js';
import type { RepoM365 } from './m365.repository.js';
import type { RepoOutbox } from './outbox.repository.js';
import type { RepoSolicitudes } from '../solicitudes/solicitudes.repository.js';
import type { RepoCandidatos } from '../candidatos/candidatos.repository.js';
import type { CvPublico } from '../documentos/documentos.model.js';
import type { RepoDocumentos } from '../documentos/documentos.repository.js';
import type { RepoEvaluaciones } from '../evaluaciones/evaluaciones.repository.js';
import type { ClienteAsistente } from '../asistente/asistente.cliente.js';
import type { RepoUsuarios, Usuario } from '../usuarios/usuarios.repository.js';
import type { ServicioAvisos } from '../avisos/avisos.service.js';
import type { ServicioNotificaciones } from '../notificaciones/notificaciones.service.js';
import type { ServicioAuditoria } from '../auditoria/auditoria.service.js';
import { construirICS } from '../notificaciones/notificaciones.ics.js';

interface Deps {
  repo: RepoM365;
  outbox: RepoOutbox;
  solicitudes: RepoSolicitudes;
  candidatos: RepoCandidatos;
  documentos: RepoDocumentos;
  evaluaciones: RepoEvaluaciones;
  cliente: ClienteM365;
  asistente: ClienteAsistente;
  notificaciones?: ServicioNotificaciones;
  avisos?: ServicioAvisos;
  auditoria?: ServicioAuditoria;
  usuarios?: RepoUsuarios;
  preguntasCargo?: (cargo: string, familia: string) => Promise<string[]>;
  credencialesConfiguradas: boolean;
  organizadorCorreo?: string;
}

function urlTarea(workspace: WorkspaceM365, tareaId: string): string {
  const params = new URLSearchParams({ planId: workspace.plannerPlanId ?? '' });
  if (workspace.plannerGroupId) params.set('groupId', workspace.plannerGroupId);
  params.set('taskId', tareaId);
  return `https://tasks.office.com/${workspace.tenantDominio}/Home/Planner/#/plantaskboard?${params.toString()}`;
}

// Fin de una entrevista de una hora, incluso si empieza a las 23:00.
function finEntrevista(fecha: string, hora: string): { fecha: string; hora: string } {
  const [h, m] = hora.split(':').map(Number);
  const inicio = new Date(Date.UTC(2000, 0, 1, h, m));
  const fin = new Date(inicio.getTime() + 60 * 60_000);
  const pad = (n: number) => String(n).padStart(2, '0');
  return {
    fecha: fin.getUTCDate() === inicio.getUTCDate() ? fecha : siguienteDia(fecha),
    hora: `${pad(fin.getUTCHours())}:${pad(fin.getUTCMinutes())}`,
  };
}

function siguienteDia(fecha: string): string {
  const d = new Date(`${fecha}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
}

// SharePoint no acepta : / \ * ? " < > | en el nombre del archivo.
function nombreArchivoSeguro(valor: string): string {
  return valor.replace(/[\\/:*?"<>|\u0000-\u001f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 100) || 'candidato';
}

// Cada informe es un archivo nuevo; la marca de tiempo evita sobrescribir
// versiones anteriores del mismo candidato.
function nombreInforme(candidato: string): string {
  const fecha = new Date().toISOString().replace(/[-:]/g, '').slice(0, 14);
  return `Informe - ${nombreArchivoSeguro(candidato)} - ${fecha}.xlsx`;
}

function fechaHoyChile(): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Santiago',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

function nombrePauta(candidato: string, cargo: string): string {
  return `Pauta - ${nombreArchivoSeguro(candidato)} - ${nombreArchivoSeguro(cargo)}.xlsx`;
}

function nombreEntrevista(candidato: string, cargo: string): string {
  return `Entrevista - ${nombreArchivoSeguro(candidato)} - ${nombreArchivoSeguro(cargo)}.docx`;
}

const BORDE_PAUTA = {
  top: { style: 'thin' as const, color: { argb: 'FFD5DDD7' } },
  left: { style: 'thin' as const, color: { argb: 'FFD5DDD7' } },
  bottom: { style: 'thin' as const, color: { argb: 'FFD5DDD7' } },
  right: { style: 'thin' as const, color: { argb: 'FFD5DDD7' } },
};

const RELLENO = (argb: string) => ({
  type: 'pattern' as const,
  pattern: 'solid' as const,
  fgColor: { argb },
});

// SharePoint devuelve notAllowed si el archivo está abierto o bloqueado.
function esConflictoArchivo(error: unknown): boolean {
  const mensaje = error instanceof Error ? error.message : '';
  return /notAllowed|conflict|no está disponible/i.test(mensaje);
}

function sufijoArchivo(): string {
  return new Date().toISOString().replace(/[-:T]/g, '').slice(0, 14);
}

// Pauta de una página: metadatos, tabla de preguntas y espacio para notas.
export async function construirPautaExcel(datos: {
  candidatoNombre: string;
  cargo: string;
  familia: string;
  responsable: string;
  preguntas: string[];
}): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  wb.creator = 'AquaChile';
  wb.created = new Date();
  const ws = wb.addWorksheet('Pauta', {
    views: [{ state: 'frozen', ySplit: 9 }],
    pageSetup: {
      orientation: 'landscape',
      fitToPage: true,
      fitToWidth: 1,
      fitToHeight: 0,
      printTitlesRow: '9:9',
      margins: { left: 0.4, right: 0.4, top: 0.5, bottom: 0.5, header: 0.2, footer: 0.2 },
    },
  });
  ws.columns = [{ width: 6 }, { width: 78 }, { width: 50 }];
  ws.properties.defaultRowHeight = 20;

  ws.mergeCells('A1:C1');
  const titulo = ws.getCell('A1');
  titulo.value = 'Pauta de entrevista psicolaboral';
  titulo.font = { name: 'Calibri', size: 16, bold: true, color: { argb: 'FFFFFFFF' } };
  titulo.fill = RELLENO('FF173B2B');
  titulo.alignment = { horizontal: 'center', vertical: 'middle' };
  ws.getRow(1).height = 32;

  ws.mergeCells('A2:C2');
  const subtitulo = ws.getCell('A2');
  subtitulo.value = 'Registra aquí la evidencia y las notas de la entrevista.';
  subtitulo.font = { size: 10, italic: true, color: { argb: 'FF5B6B60' } };
  subtitulo.alignment = { horizontal: 'center', vertical: 'middle' };
  ws.getRow(2).height = 20;

  const metadatos: [string, string][] = [
    ['Candidato', datos.candidatoNombre],
    ['Cargo', datos.cargo],
    ['Familia', datos.familia],
    ['Fecha', fechaHoyChile()],
    ['Evaluador', datos.responsable],
  ];
  metadatos.forEach(([etiqueta, valor], indice) => {
    const fila = 3 + indice;
    const celdaEtiqueta = ws.getCell(`A${fila}`);
    celdaEtiqueta.value = etiqueta;
    celdaEtiqueta.font = { bold: true, size: 10, color: { argb: 'FF173B2B' } };
    celdaEtiqueta.fill = RELLENO('FFF1F5F2');
    celdaEtiqueta.alignment = { vertical: 'middle' };
    ws.mergeCells(`B${fila}:C${fila}`);
    const celdaValor = ws.getCell(`B${fila}`);
    celdaValor.value = valor;
    celdaValor.font = { size: 11 };
    celdaValor.alignment = { vertical: 'middle', wrapText: true };
    for (const columna of ['A', 'B', 'C']) {
      ws.getCell(`${columna}${fila}`).border = BORDE_PAUTA;
    }
    ws.getRow(fila).height = 20;
  });

  const encabezados = ['N°', 'Pregunta de entrevista', 'Notas / evidencia'];
  encabezados.forEach((texto, indice) => {
    const celda = ws.getCell(9, indice + 1);
    celda.value = texto;
    celda.font = { bold: true, size: 11, color: { argb: 'FFFFFFFF' } };
    celda.fill = RELLENO('FF2E5D45');
    celda.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
    celda.border = BORDE_PAUTA;
  });
  ws.getRow(9).height = 24;

  datos.preguntas.forEach((pregunta, indice) => {
    const fila = 10 + indice;
    const numero = ws.getCell(`A${fila}`);
    numero.value = indice + 1;
    numero.font = { size: 11, bold: true };
    numero.alignment = { horizontal: 'center', vertical: 'top' };
    const celdaPregunta = ws.getCell(`B${fila}`);
    celdaPregunta.value = pregunta;
    celdaPregunta.font = { size: 11 };
    celdaPregunta.alignment = { wrapText: true, vertical: 'top' };
    const celdaNotas = ws.getCell(`C${fila}`);
    celdaNotas.value = '';
    celdaNotas.font = { size: 11 };
    celdaNotas.alignment = { wrapText: true, vertical: 'top' };
    for (const columna of ['A', 'B', 'C']) {
      const celda = ws.getCell(`${columna}${fila}`);
      celda.border = BORDE_PAUTA;
      if (indice % 2 === 1) celda.fill = RELLENO('FFF9FBF9');
    }
    ws.getRow(fila).height = 54;
  });

  const filaObservaciones = 10 + datos.preguntas.length + 1;
  ws.mergeCells(`A${filaObservaciones}:C${filaObservaciones}`);
  const tituloObservaciones = ws.getCell(`A${filaObservaciones}`);
  tituloObservaciones.value = 'Observaciones generales';
  tituloObservaciones.font = { bold: true, size: 11, color: { argb: 'FFFFFFFF' } };
  tituloObservaciones.fill = RELLENO('FF2E5D45');
  tituloObservaciones.alignment = { vertical: 'middle' };
  ws.getRow(filaObservaciones).height = 24;

  ws.mergeCells(`A${filaObservaciones + 1}:C${filaObservaciones + 1}`);
  const observaciones = ws.getCell(`A${filaObservaciones + 1}`);
  observaciones.value = '';
  observaciones.alignment = { wrapText: true, vertical: 'top' };
  observaciones.border = BORDE_PAUTA;
  ws.getRow(filaObservaciones + 1).height = 100;

  const buffer = await wb.xlsx.writeBuffer();
  return Buffer.from(buffer);
}

interface Evidencia {
  cita?: string;
}
export interface DatosInforme {
  sintesis?: string;
  fortalezas?: Array<Evidencia & { texto?: string }>;
  brechas?: Array<Evidencia & { texto?: string }>;
  competencias?: Array<Evidencia & { nombre?: string; evidencia?: string }>;
  preguntas?: Array<Evidencia & { pregunta?: string; respuesta?: string }>;
  evidencia_insuficiente?: string[];
  recomendacion_apuntes?: string;
  observacion_proceso?: string[];
}

// Un informe solo cita tiempos que existen en el VTT. Lo demás se descarta.
function tiemposDelVtt(vtt: string): Set<string> {
  return new Set([...vtt.matchAll(/^(\d{2}:\d{2}:\d{2})\.\d{3}\s+-->/gm)].map((m) => m[1]));
}

function citaExiste(cita: string | undefined, tiempos: Set<string>): boolean {
  return (cita?.match(/\d{2}:\d{2}:\d{2}/g) ?? []).some((t) => tiempos.has(t));
}

export function validarEvidencias(datos: DatosInforme, vtt: string): void {
  const tiempos = tiemposDelVtt(vtt);
  const sinEvidencia = new Set(datos.evidencia_insuficiente ?? []);
  const filtrar = <T extends Evidencia>(items: T[] | undefined, etiqueta: string): T[] =>
    (items ?? []).filter((item) => {
      if (citaExiste(item.cita, tiempos)) return true;
      const valor =
        'texto' in item ? item.texto : 'nombre' in item ? item.nombre : 'pregunta' in item ? item.pregunta : 'sin detalle';
      sinEvidencia.add(`${etiqueta}: ${valor ?? 'sin detalle'}`);
      return false;
    });
  datos.fortalezas = filtrar(datos.fortalezas, 'Fortaleza sin cita verificable');
  datos.brechas = filtrar(datos.brechas, 'Brecha sin cita verificable');
  datos.competencias = filtrar(datos.competencias, 'Competencia sin cita verificable');
  datos.preguntas = filtrar(datos.preguntas, 'Respuesta sin cita verificable');
  datos.evidencia_insuficiente = [...sinEvidencia];
}

function normalizarPregunta(valor: string): string {
  return valor
    .toLowerCase()
    .replace(/^\s*\d+[.)]\s*/, '')
    .replace(/\s+/g, ' ')
    .trim();
}

// El tablero de reclutamiento solo muestra estas tres etapas.
const ETAPAS_TABLERO = ['Evaluación Recibida', 'Entrevista Agendada', 'Entrevista Realizada'] as const;
type EtapaTablero = (typeof ETAPAS_TABLERO)[number];

function esEtapaTablero(valor: string): valor is EtapaTablero {
  return (ETAPAS_TABLERO as readonly string[]).includes(valor);
}

export function crearServicioM365({ repo, outbox, solicitudes, candidatos, documentos, evaluaciones, cliente, asistente, notificaciones, avisos, auditoria, usuarios, preguntasCargo, credencialesConfiguradas, organizadorCorreo }: Deps) {
  // Preguntas del perfil aprobado del cargo; si no hay, usa la pauta de la familia.
  async function preguntasEfectivas(cargo: string, familia: string): Promise<string[]> {
    const delPerfil = preguntasCargo ? await preguntasCargo(cargo, familia) : [];
    return delPerfil.length ? delPerfil : (PREGUNTAS_POR_FAMILIA[familia] ?? []);
  }

  async function exigirWorkspace(): Promise<WorkspaceM365> {
    const workspace = await repo.obtener();
    if (!workspace) {
      throw new HttpError(409, 'Configura el workspace de Microsoft 365 antes de consultar datos');
    }
    return workspace;
  }

  // El evaluador solo opera sobre las solicitudes que tiene asignadas.
  async function solicitudPropia(id: string, usuario?: Usuario) {
    const solicitud = await solicitudes.obtener(id);
    if (!solicitud) throw noEncontrado('Solicitud');
    if (usuario?.rol === 'evaluador' && solicitud.responsableId !== usuario.id) {
      throw noEncontrado('Solicitud');
    }
    return solicitud;
  }

  // Borra los Año/Mes antiguos que quedaron vacíos tras mover sus carpetas.
  async function limpiarAniosVacios(workspace: WorkspaceM365): Promise<void> {
    const anios = (await cliente.listarItems(workspace, ''))
      .filter((item) => item.esCarpeta && /^\d{4}$/.test(item.nombre));
    for (const anio of anios) {
      const meses = (await cliente.listarItems(workspace, anio.nombre))
        .filter((item) => item.esCarpeta && /^\d{2}$/.test(item.nombre));
      for (const mes of meses) {
        if ((await cliente.listarItems(workspace, `${anio.nombre}/${mes.nombre}`)).length === 0) {
          await cliente.eliminarItem(workspace, mes.id);
        }
      }
      if ((await cliente.listarItems(workspace, anio.nombre)).length === 0) {
        await cliente.eliminarItem(workspace, anio.id);
      }
    }
  }

  async function carpetaDe(solicitudId: string): Promise<{ workspace: WorkspaceM365; folderId: string }> {
    const workspace = await exigirWorkspace();
    const solicitud = await solicitudes.obtener(solicitudId);
    if (!solicitud) throw noEncontrado('Solicitud');
    if (solicitud.sharepointFolderId) return { workspace, folderId: solicitud.sharepointFolderId };

    const carpeta = await cliente.asegurarRuta(workspace, rutaCarpeta(solicitud));
    await solicitudes.marcarSync(solicitudId, {
      sharepointFolderId: carpeta.id,
      sharepointFolderUrl: carpeta.webUrl,
      sharepointFolderPath: rutaCarpeta(solicitud).join('/'),
    });
    return { workspace, folderId: carpeta.id };
  }

  function horaChile(): string {
    return new Intl.DateTimeFormat('en-GB', {
      timeZone: 'America/Santiago',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).format(new Date());
  }

  async function avisarSolicitud(
    solicitud: { id: string; candidatoNombre: string; cargo: string; responsableId: string | null },
    tipo: string,
    titulo: string,
    cuerpo: string,
    clave: string,
  ): Promise<void> {
    const enlace = `/solicitudes/${solicitud.id}`;
    if (solicitud.responsableId) {
      await avisos?.crearParaUsuario(solicitud.responsableId, { tipo, titulo, cuerpo, enlace, clave });
    } else {
      await avisos?.crearParaRol('analista', { tipo, titulo, cuerpo, enlace, clave });
    }
  }

  // Cierra la etapa con el fin real de la reunión. El reporte de asistencia es
  // la señal confiable: un horario vencido sin reporte no prueba que ocurrió.
  async function reconciliarReuniones(): Promise<number> {
    const workspace = await repo.obtener();
    if (!workspace) return 0;
    const lista = await solicitudes.listar({ limit: 500 });
    const hoy = fechaHoyChile();
    const ahora = horaChile();
    let cambios = 0;

    for (const solicitud of lista) {
      if (!['Entrevista Agendada', 'Entrevista Realizada'].includes(solicitud.etapaPlanner)) continue;
      if (solicitud.reunionFinEn) continue;
      if (!solicitud.teamsMeetingId || !solicitud.fechaEntrevista || !solicitud.horaEntrevista) continue;
      const fin = finEntrevista(solicitud.fechaEntrevista, solicitud.horaEntrevista);
      const vencida = fin.fecha < hoy || (fin.fecha === hoy && fin.hora <= ahora);
      if (!vencida) continue;

      try {
        const reportes = await cliente.listarReportesAsistencia(
          workspace,
          solicitud.teamsMeetingId,
          solicitud.joinWebUrl,
        );
        if (!reportes.length) continue;
        const ultimo = reportes[0];
        const actualizada = await solicitudes.marcarReunionRealizada(solicitud.id, {
          inicio: ultimo.inicio,
          fin: ultimo.fin,
        });
        if (!actualizada) continue;
        cambios += 1;
        if (solicitud.etapaPlanner === 'Entrevista Agendada') {
          await avisarSolicitud(
            actualizada,
            'entrevista_finalizada',
            'Entrevista finalizada',
            `${actualizada.candidatoNombre} · ${actualizada.cargo}. La transcripción está pendiente; suele tardar entre 5 y 15 minutos.`,
            `entrevista:${solicitud.id}:fin`,
          );
        }
      } catch (error) {
        console.error('Reconciliación de asistencia:', error instanceof Error ? error.message : error);
      }
    }
    return cambios;
  }

  return {
    async estado() {
      return {
        credencialesConfiguradas,
        workspace: await repo.obtener(),
      };
    },

    guardar: (datos: DatosWorkspaceM365) => repo.guardar(datos),

    async probar() {
      return cliente.probar(await exigirWorkspace());
    },

    async tareas() {
      const workspace = await exigirWorkspace();
      if (!workspace.plannerPlanId) {
        throw new HttpError(409, 'Configura el plan de Planner en el workspace');
      }
      const tareas = await cliente.listarTareas(workspace);
      return tareas.map((tarea) => ({ ...tarea, url: urlTarea(workspace, tarea.id) }));
    },

    async items(ruta: string) {
      const workspace = await exigirWorkspace();
      return cliente.listarItems(workspace, normalizarRuta(ruta));
    },

    async reuniones(desde?: string, hasta?: string) {
      const workspace = await exigirWorkspace();
      if (!workspace.organizerId) {
        throw new HttpError(409, 'Configura el organizador de Teams en el workspace');
      }
      const rango = rangoReuniones(desde, hasta);
      return cliente.listarReuniones(workspace, rango.desde, rango.hasta);
    },

    // Mueve la carpeta de la solicitud al evaluador actual si cambió la ruta.
    async reubicarCarpeta(id: string) {
      const solicitud = await solicitudes.obtener(id);
      if (!solicitud?.sharepointFolderId) return false;
      const ruta = rutaCarpeta(solicitud);
      const rutaTexto = ruta.join('/');
      if (solicitud.sharepointFolderPath === rutaTexto) return false;

      const workspace = await exigirWorkspace();
      const padre = await cliente.asegurarRuta(workspace, ruta.slice(0, -1));
      const carpeta = await cliente.moverCarpeta(
        workspace,
        solicitud.sharepointFolderId,
        padre.id,
        ruta.at(-1) ?? solicitud.candidatoNombre,
      );
      await solicitudes.marcarSync(id, {
        sharepointFolderId: carpeta.id,
        sharepointFolderUrl: carpeta.webUrl,
        sharepointFolderPath: rutaTexto,
      });
      return true;
    },

    // Encuela la carpeta y la tarea solo si aún no existen.
    async sincronizarSolicitud(id: string) {
      const solicitud = await solicitudes.obtener(id);
      if (!solicitud) throw noEncontrado('Solicitud');
      const titulo = `${solicitud.candidatoNombre} - ${solicitud.cargo}`;
      const ruta = rutaCarpeta(solicitud);
      const carpeta = solicitud.sharepointFolderId
        ? null
        : await outbox.encolar(id, 'crear_carpeta_sharepoint', { ruta, nombre: ruta.at(-1) });
      const tarea = solicitud.plannerTaskId
        ? null
        : await outbox.encolar(id, 'crear_tarea_planner', { titulo, etapa: solicitud.etapaPlanner });
      const actuales = await documentos.listar(id);
      const faltanDocumentos = ['entrevista', 'informe']
        .some((tipo) => !actuales.some((documento) => documento.tipo === tipo));
      const documentosPendientes = faltanDocumentos
        ? await outbox.encolar(id, 'generar_informe', {})
        : null;
      return { carpeta, tarea, documentos: documentosPendientes };
    },

    // Encola el movimiento del CV para que la aceptación no espere a SharePoint.
    async encolarMoverCv(id: string, cv: CvPublico) {
      return outbox.encolar(id, 'mover_cv', { cv });
    },

    // Lo ejecuta el worker: asegura la carpeta y mueve el CV desde la bandeja.
    async moverCv(id: string, cv: CvPublico) {
      if (!cv.itemId) return;
      const actual = (await documentos.listar(id)).find((documento) => documento.tipo === 'cv');
      if (actual?.url && actual.url !== cv.url) return;

      const { workspace, folderId } = await carpetaDe(id);
      const item = await cliente.moverArchivo(workspace, cv.itemId, folderId, cv.nombre);
      await documentos.guardar({
        solicitudId: id,
        tipo: 'cv',
        nombreOriginal: cv.nombre,
        mime: cv.mime,
        bytes: cv.bytes,
        url: item.url ?? cv.url,
        proveedor: 'sharepoint',
        itemId: item.id,
        textoExtraido: cv.textoExtraido,
        creadoPor: null,
      });
    },

    // Genera el paquete de la reunión: pauta Excel de la familia y Word vacío
    // para las notas del evaluador. Si ya existe un documento, no lo pisa.
    async generarDocumentosFamilia(id: string) {
      const solicitud = await solicitudes.obtener(id);
      if (!solicitud) throw noEncontrado('Solicitud');
      const existentes = await documentos.listar(id);
      const yaExiste = (tipo: 'entrevista' | 'informe') =>
        existentes.some((documento) => documento.tipo === tipo);
      if (yaExiste('entrevista') && yaExiste('informe')) return { creados: [] as string[] };

      const { workspace, folderId } = await carpetaDe(id);
      const creados: string[] = [];
      const mimeXlsx = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
      const mimeDocx = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';

      if (!yaExiste('informe')) {
        const preguntas = await preguntasEfectivas(solicitud.cargo, solicitud.familia);
        const buffer = await construirPautaExcel({
          candidatoNombre: solicitud.candidatoNombre,
          cargo: solicitud.cargo,
          familia: solicitud.familia,
          responsable: solicitud.responsableNombre ?? 'Sin asignar',
          preguntas,
        });
        let nombre = nombrePauta(solicitud.candidatoNombre, solicitud.cargo);
        let item;
        try {
          item = await cliente.subirArchivo(workspace, folderId, nombre, buffer, mimeXlsx);
        } catch (error) {
          if (!esConflictoArchivo(error)) throw error;
          nombre = nombre.replace(/\.xlsx$/, ` - ${sufijoArchivo()}.xlsx`);
          item = await cliente.subirArchivo(workspace, folderId, nombre, buffer, mimeXlsx);
        }
        await documentos.guardar({
          solicitudId: id,
          tipo: 'informe',
          nombreOriginal: nombre,
          mime: mimeXlsx,
          bytes: buffer.length,
          url: item.url,
          proveedor: 'sharepoint',
          itemId: item.id,
          textoExtraido: null,
          creadoPor: null,
        });
        creados.push('informe');
      }

      if (!yaExiste('entrevista')) {
        const doc = new Document({
          sections: [{
            properties: {},
            children: [
              new Paragraph({ text: 'Entrevista psicolaboral', heading: HeadingLevel.HEADING_1 }),
              new Paragraph({
                children: [new TextRun({ text: `Candidato: ${solicitud.candidatoNombre}`, bold: true })],
              }),
              new Paragraph({ text: `Cargo: ${solicitud.cargo}` }),
              new Paragraph({ text: `Familia: ${solicitud.familia}` }),
              new Paragraph({ text: `Fecha: ${fechaHoyChile()}` }),
              new Paragraph({ text: `Evaluador: ${solicitud.responsableNombre ?? 'Sin asignar'}` }),
              new Paragraph({ text: '' }),
              new Paragraph({ text: 'Notas de entrevista', heading: HeadingLevel.HEADING_2 }),
              ...Array.from({ length: 18 }, () => new Paragraph({ text: '' })),
            ],
          }],
        });
        const buffer = await Packer.toBuffer(doc);
        let nombre = nombreEntrevista(solicitud.candidatoNombre, solicitud.cargo);
        let item;
        try {
          item = await cliente.subirArchivo(workspace, folderId, nombre, buffer, mimeDocx);
        } catch (error) {
          if (!esConflictoArchivo(error)) throw error;
          nombre = nombre.replace(/\.docx$/, ` - ${sufijoArchivo()}.docx`);
          item = await cliente.subirArchivo(workspace, folderId, nombre, buffer, mimeDocx);
        }
        await documentos.guardar({
          solicitudId: id,
          tipo: 'entrevista',
          nombreOriginal: nombre,
          mime: mimeDocx,
          bytes: buffer.length,
          url: item.url,
          proveedor: 'sharepoint',
          itemId: item.id,
          textoExtraido: null,
          creadoPor: null,
        });
        creados.push('entrevista');
      }

      return { creados };
    },

    async reconciliar() {
      const workspace = await repo.obtener();
      if (!workspace) return 0;
      const pendientes = await solicitudes.listar({ limit: 500 });
      let cambios = 0;
      for (const solicitud of pendientes) {
        const ruta = rutaCarpeta(solicitud);
        const rutaTexto = ruta.join('/');
        if (solicitud.sharepointFolderId && solicitud.sharepointFolderPath !== rutaTexto) {
          try {
            const padre = await cliente.asegurarRuta(workspace, ruta.slice(0, -1));
            const carpeta = await cliente.moverCarpeta(
              workspace,
              solicitud.sharepointFolderId,
              padre.id,
              ruta.at(-1) ?? solicitud.candidatoNombre,
            );
            await solicitudes.marcarSync(solicitud.id, {
              sharepointFolderId: carpeta.id,
              sharepointFolderUrl: carpeta.webUrl,
              sharepointFolderPath: rutaTexto,
            });
            cambios += 1;
          } catch (error) {
            console.error('Reconciliación carpeta:', error instanceof Error ? error.message : error);
          }
        }
        if (!solicitud.sharepointFolderId || !solicitud.plannerTaskId) {
          await this.sincronizarSolicitud(solicitud.id);
          cambios += 1;
        }
      }
      try {
        await limpiarAniosVacios(workspace);
      } catch (error) {
        console.error('Limpieza de carpetas M365:', error instanceof Error ? error.message : error);
      }
      return cambios;
    },

    // Tablero real de Planner: buckets + tareas vinculadas a solicitudes.
    // El evaluador solo ve las solicitudes que tiene asignadas.
    async tablero(usuario?: Usuario) {
      const workspace = await exigirWorkspace();
      if (!workspace.plannerPlanId) throw new HttpError(409, 'Configura el plan de Planner');
      const [buckets, tareas, solicitudesLocales] = await Promise.all([
        cliente.listarBuckets(workspace),
        cliente.listarTareas(workspace),
        solicitudes.listar(usuario?.rol === 'evaluador' ? { responsableId: usuario.id, limit: 500 } : { limit: 500 }),
      ]);
      const porTarea = new Map(solicitudesLocales.filter((s) => s.plannerTaskId).map((s) => [s.plannerTaskId!, s]));
      const porNombre = new Map(buckets.map((b) => [b.name, b]));
      const columnas = ETAPAS_TABLERO.map((nombre) => ({
        id: porNombre.get(nombre)?.id ?? nombre,
        nombre,
      }));
      const idColumna = new Map(columnas.map((c) => [c.nombre, c.id]));
      const vinculadas = tareas
        .filter((tarea) => porTarea.has(tarea.id))
        .map((tarea) => {
          const solicitud = porTarea.get(tarea.id)!;
          // La etapa final antigua se muestra dentro de Entrevista Realizada.
          const nombre = tarea.bucketNombre === 'Informe enviado' ? 'Entrevista Realizada' : tarea.bucketNombre;
          if (!esEtapaTablero(nombre)) return null;
          return {
            ...tarea,
            bucketId: idColumna.get(nombre) ?? nombre,
            bucketNombre: nombre,
            url: urlTarea(workspace, tarea.id),
            solicitudId: solicitud.id,
            candidatoNombre: solicitud.candidatoNombre,
            cargo: solicitud.cargo,
            familia: solicitud.familia,
            estado: solicitud.estado,
            etapaPlanner: nombre,
            sharepointFolderUrl: solicitud.sharepointFolderUrl,
            fechaEntrevista: solicitud.fechaEntrevista,
            horaEntrevista: solicitud.horaEntrevista,
            joinWebUrl: solicitud.joinWebUrl,
            transcriptStatus: solicitud.transcriptStatus,
            informeIaEstado: solicitud.informeIaEstado,
            responsableId: solicitud.responsableId,
            responsableNombre: solicitud.responsableNombre,
          };
        })
        .filter((tarea): tarea is NonNullable<typeof tarea> => tarea !== null);
      return { buckets: columnas, tareas: vinculadas };
    },

    // Archivos reales de SharePoint, enriquecidos con la solicitud vinculada.
    async archivos(ruta: string, usuario?: Usuario, solicitudId?: string) {
      const workspace = await exigirWorkspace();
      let rutaFinal = normalizarRuta(ruta);
      if (solicitudId) {
        const solicitud = await solicitudPropia(solicitudId, usuario);
        const base = solicitud.sharepointFolderPath ?? rutaCarpeta(solicitud).join('/');
        rutaFinal = [base, rutaFinal].filter(Boolean).join('/');
      } else if (usuario?.rol === 'evaluador') {
        throw new HttpError(403, 'Indica la solicitud para abrir sus archivos');
      }
      const [items, solicitudesLocales] = await Promise.all([
        cliente.listarItems(workspace, rutaFinal),
        solicitudes.listar({ limit: 500 }),
      ]);
      const porCarpeta = new Map(
        solicitudesLocales.filter((s) => s.sharepointFolderId).map((s) => [s.sharepointFolderId!, s]),
      );
      return items.map((item: ItemDrive) => {
        const solicitud = porCarpeta.get(item.id);
        return {
          ...item,
          solicitud: solicitud
            ? {
                id: solicitud.id,
                candidatoNombre: solicitud.candidatoNombre,
                cargo: solicitud.cargo,
                familia: solicitud.familia,
                estado: solicitud.estado,
                etapaPlanner: solicitud.etapaPlanner,
                informeIaEstado: solicitud.informeIaEstado,
              }
            : null,
        };
      });
    },

    async moverTareaPlanner(id: string, etapa: string) {
      const solicitud = await solicitudes.obtener(id);
      if (!solicitud?.plannerTaskId) return false;
      const workspace = await exigirWorkspace();
      const buckets = await cliente.listarBuckets(workspace);
      let bucket = buckets.find((b) => b.name === etapa);
      if (!bucket) bucket = await cliente.crearBucket(workspace, etapa);
      await cliente.moverTareaPlanner(workspace, solicitud.plannerTaskId, bucket.id);
      return true;
    },

    // Encuela el envío del informe al correo del candidato.
    async enviarCorreoSolicitud(id: string, usuario?: Usuario) {
      const solicitud = await solicitudPropia(id, usuario);
      const candidato = await candidatos.obtener(solicitud.candidatoId);
      if (!candidato) throw noEncontrado('Candidato');
      await auditoria?.registrar({
        actorId: usuario?.id ?? null,
        actorRol: usuario?.rol ?? null,
        entidad: 'solicitud',
        entidadId: id,
        accion: 'informe_enviado',
        datos: { destinatario: candidato.correo },
      });
      return outbox.encolar(id, 'enviar_correo', {
        para: candidato.correo,
        asunto: `Informe de selección — ${solicitud.cargo}`,
        cuerpo: `Hola ${candidato.nombre}, tu informe de selección para ${solicitud.cargo} está listo.`,
      });
    },

    // Agenda al instante: guarda fecha/hora y deja Teams en el outbox.
    async agendar(id: string, fecha: string, hora: string, organizador?: string, usuario?: Usuario) {
      const solicitud = await solicitudPropia(id, usuario);
      if (solicitud.estado === 'Finalizada') throw new HttpError(409, 'Una solicitud finalizada no se puede agendar');
      if (!solicitud.responsableId) throw new HttpError(409, 'Asigna un responsable antes de agendar');

      await solicitudes.marcarReunion(id, {
        fechaEntrevista: fecha,
        horaEntrevista: hora,
        teamsMeetingId: null,
        joinWebUrl: null,
      });
      await outbox.encolar(id, 'agendar_entrevista', { fecha, hora, organizador: organizador ?? null });
      await auditoria?.registrar({
        actorId: usuario?.id ?? null,
        actorRol: usuario?.rol ?? null,
        entidad: 'solicitud',
        entidadId: id,
        accion: 'entrevista_agendada',
        datos: { fecha, hora, calendario: 'teams' },
      });
      return { solicitud: await solicitudes.obtener(id), joinWebUrl: null };
    },

    // Worker: crea la reunión de Teams, mueve Planner y notifica.
    async crearReunionEntrevista(id: string, fecha: string, hora: string, organizador?: string) {
      const solicitud = await solicitudes.obtener(id);
      if (!solicitud) throw noEncontrado('Solicitud');
      if (solicitud.joinWebUrl) return;
      const candidato = await candidatos.obtener(solicitud.candidatoId);
      if (!candidato) throw noEncontrado('Candidato');

      const workspace = await exigirWorkspace();
      const fin = finEntrevista(fecha, hora);
      const datosReunion = {
        asunto: `Entrevista - ${solicitud.candidatoNombre} - ${solicitud.cargo}`,
        inicio: `${fecha}T${hora}:00`,
        fin: `${fin.fecha}T${fin.hora}:00`,
        // Brevo manda la invitación .ics al candidato; Graph solo crea la
        // reunión para no duplicar la invitación en su calendario.
        invitados: [] as string[],
      };
      let reunion;
      try {
        reunion = await cliente.crearReunion(workspace, { ...datosReunion, organizador });
      } catch (error) {
        // Si el buzón del usuario que movió la tarjeta no está habilitado en Graph,
        // se usa el organizador configurado para no bloquear la entrevista.
        if (!organizador) throw error;
        reunion = await cliente.crearReunion(workspace, datosReunion);
      }

      let onlineMeetingId = reunion.id;
      if (reunion.joinUrl) {
        try {
          onlineMeetingId = await cliente.obtenerOnlineMeetingId(workspace, reunion.joinUrl);
          await cliente.actualizarReunionOnline(workspace, onlineMeetingId, {
            allowRecording: true,
            allowTranscription: true,
            recordAutomatically: true,
          }, reunion.joinUrl);
        } catch (error) {
          console.warn('No se pudo configurar grabación/transcripción automática:', error instanceof Error ? error.message : error);
        }
      }

      await solicitudes.marcarReunion(id, {
        fechaEntrevista: fecha,
        horaEntrevista: hora,
        teamsMeetingId: onlineMeetingId,
        joinWebUrl: reunion.joinUrl,
      });
      await this.moverTareaPlanner(id, 'Entrevista Agendada');
      await this.sincronizarSolicitud(id);

      const actualizada = await solicitudes.obtener(id);
      if (actualizada && notificaciones) {
        const responsable = actualizada.responsableId && usuarios
          ? await usuarios.obtener(actualizada.responsableId)
          : null;
        await notificaciones.encolar({
          plantilla: 'entrevista_agendada',
          destinatario: candidato.correo,
          candidatoId: candidato.id,
          solicitudId: id,
          datos: {
            nombre: candidato.nombre,
            cargo: solicitud.cargo,
            fecha,
            hora,
            enlace: reunion.joinUrl,
            responsable: responsable?.nombre,
          },
          metadata: {
            clave: `v${actualizada.icsSequence}`,
            ics: construirICS({
              solicitudId: id,
              secuencia: actualizada.icsSequence,
              fecha,
              hora,
              resumen: `Entrevista AquaChile · ${solicitud.cargo}`,
              descripcion: `Entrevista para el cargo ${solicitud.cargo}.${reunion.joinUrl ? `\nEnlace: ${reunion.joinUrl}` : ''}`,
              ubicacion: reunion.joinUrl,
              asistente: candidato.correo,
              organizador: organizadorCorreo,
            }),
          },
        });
        if (responsable) {
          await notificaciones.encolar({
            plantilla: 'entrevista_agendada',
            destinatario: responsable.correo,
            candidatoId: candidato.id,
            solicitudId: id,
            datos: {
              nombre: responsable.nombre,
              cargo: solicitud.cargo,
              fecha,
              hora,
              enlace: reunion.joinUrl,
              responsable: responsable.nombre,
            },
            metadata: {
              ics: construirICS({
                solicitudId: id,
                secuencia: actualizada.icsSequence,
                fecha,
                hora,
                resumen: `Entrevista AquaChile · ${solicitud.cargo}`,
                descripcion: `Entrevista con ${candidato.nombre} para el cargo ${solicitud.cargo}.${reunion.joinUrl ? `\nEnlace: ${reunion.joinUrl}` : ''}`,
                ubicacion: reunion.joinUrl,
                asistente: responsable.correo,
                organizador: organizadorCorreo,
              }),
            },
          });
        }
      }

      return { solicitud: await solicitudes.obtener(id), joinWebUrl: reunion.joinUrl };
    },

    // Mueve el evento de Teams cuando el analista cambia la fecha en Planner.
    async moverReunionEntrevista(id: string, fecha: string, hora: string) {
      const solicitud = await solicitudes.obtener(id);
      if (!solicitud?.teamsMeetingId || solicitud.calendarioTipo !== 'teams') return;
      const workspace = await exigirWorkspace();
      const fin = finEntrevista(fecha, hora);
      await cliente.moverReunion(workspace, solicitud.teamsMeetingId, {
        inicio: `${fecha}T${hora}:00`,
        fin: `${fin.fecha}T${fin.hora}:00`,
      });
    },

    // Cancela el evento de Teams al anular la entrevista.
    async cancelarReunionEntrevista(id: string) {
      const solicitud = await solicitudes.obtener(id);
      if (!solicitud?.teamsMeetingId) return;
      const workspace = await exigirWorkspace();
      await cliente.eliminarReunion(workspace, solicitud.teamsMeetingId);
    },

    // Agrega los usuarios internos al grupo M365 que da acceso al sitio.
    async sincronizarEquipo() {
      const workspace = await exigirWorkspace();
      if (!workspace.plannerGroupId) throw new HttpError(409, 'Configura el Group ID del equipo en Microsoft 365');
      if (!usuarios) throw new HttpError(503, 'No está disponible el repositorio de usuarios');
      const internos = await usuarios.listar();
      const miembros = await cliente.listarMiembrosGrupo(workspace, workspace.plannerGroupId);
      const ids = new Set(miembros.map((m) => m.id));
      const agregados: string[] = [];
      const errores: { correo: string; error: string }[] = [];

      for (const usuario of internos) {
        try {
          const graphUser = await cliente.obtenerUsuarioPorCorreo(workspace, usuario.correo);
          if (!graphUser) {
            errores.push({ correo: usuario.correo, error: 'No existe en Microsoft 365' });
            continue;
          }
          if (ids.has(graphUser.id)) continue;
          await cliente.agregarMiembroGrupo(workspace, workspace.plannerGroupId, graphUser.id);
          ids.add(graphUser.id);
          agregados.push(usuario.correo);
        } catch (error) {
          errores.push({
            correo: usuario.correo,
            error: error instanceof Error ? error.message : 'Error desconocido',
          });
        }
      }

      return { grupo: workspace.plannerGroupId, total: internos.length, agregados, errores };
    },

    // Worker automático: busca transcripciones nuevas y genera el informe IA.
    async procesarPendientes() {
      await reconciliarReuniones();
      const lista = await solicitudes.listar({ limit: 500 });
      const hoy = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Santiago' }).format(new Date());
      let procesadas = 0;
      for (const solicitud of lista) {
        if (!solicitud.teamsMeetingId && !solicitud.joinWebUrl) continue;
        if (solicitud.transcriptStatus === 'pendiente') {
          try {
            const resultado = await this.procesarTranscripcion(solicitud.id);
            if (resultado.estado === 'pendiente') {
              // shortcut: si la reunión fue antes de hoy y no hay transcript,
              // se asume que no se transcribió; no reintentar para siempre.
              if (solicitud.fechaEntrevista && solicitud.fechaEntrevista < hoy) {
                await solicitudes.marcarTranscripcion(solicitud.id, { status: 'sin_transcripcion', url: null });
                await avisarSolicitud(
                  solicitud,
                  'transcripcion_sin_generar',
                  'Transcripción no disponible',
                  `${solicitud.candidatoNombre} · ${solicitud.cargo}. No se generó una transcripción para la entrevista; revisa la grabación en Teams.`,
                  `transcripcion:${solicitud.id}:sin`,
                );
              }
              continue;
            }
          } catch (error) {
            console.error('Transcripción M365:', error instanceof Error ? error.message : error);
            continue;
          }
        }
        const actual = await solicitudes.obtener(solicitud.id);
        if (!actual?.transcriptText || actual.informeIaEstado === 'listo') continue;
        try {
          await this.generarInformeIA(solicitud.id);
          procesadas += 1;
        } catch (error) {
          await solicitudes.marcarInformeIa(solicitud.id, 'error');
          console.error('Informe IA:', error instanceof Error ? error.message : error);
        }
      }
      return procesadas;
    },

    // Genera el informe Excel con los datos de la evaluación y las preguntas
    // propuestas para la familia, y lo sube a la carpeta de SharePoint.
    async generarInforme(id: string, usuario?: Usuario) {
      const solicitud = await solicitudPropia(id, usuario);
      const lista = await evaluaciones.listar(id);
      const evaluacion = lista.find((e) => e.estado === 'Completada') ?? lista[0] ?? null;
      const preguntas = await preguntasEfectivas(solicitud.cargo, solicitud.familia);

      const filas: (string | number)[][] = [
        ['Informe de evaluación psicolaboral'],
        ['Candidato', solicitud.candidatoNombre],
        ['Cargo', solicitud.cargo],
        ['Familia', solicitud.familia],
        ['Fecha', new Date().toISOString().slice(0, 10)],
        ['Resultado', evaluacion?.resultado ?? 'Pendiente'],
        ['Observaciones', evaluacion?.observaciones ?? ''],
        [],
        ['Preguntas de entrevista', 'Notas'],
        ...preguntas.map((pregunta) => [pregunta, '']),
      ];

      const libro = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(libro, XLSX.utils.aoa_to_sheet(filas), 'Informe');
      const buffer = XLSX.write(libro, { type: 'buffer', bookType: 'xlsx' }) as Buffer;

      const { workspace, folderId } = await carpetaDe(id);
      const nombre = nombreInforme(solicitud.candidatoNombre);
      const mime = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
      const item = await cliente.subirArchivo(workspace, folderId, nombre, buffer, mime);

      const documento = await documentos.guardar({
        solicitudId: id,
        tipo: 'informe',
        nombreOriginal: nombre,
        mime,
        bytes: buffer.length,
        url: item.url,
        proveedor: 'sharepoint',
        itemId: item.id,
        textoExtraido: null,
        creadoPor: null,
      });
      await auditoria?.registrar({
        actorId: usuario?.id ?? null,
        actorRol: usuario?.rol ?? null,
        entidad: 'solicitud',
        entidadId: id,
        accion: 'informe_generado',
        datos: { documento: documento.nombreOriginal },
      });
      return documento;
    },

    // Descarga la transcripción VTT de la reunión de Teams y la guarda en la
    // carpeta de SharePoint. Si aún no está lista, deja el estado pendiente.
    async procesarTranscripcion(id: string, usuario?: Usuario) {
      const solicitud = await solicitudPropia(id, usuario);
      if (!solicitud.teamsMeetingId && !solicitud.joinWebUrl) throw new HttpError(409, 'La solicitud no tiene reunión de Teams');
      const workspace = await exigirWorkspace();

      const reunionId = solicitud.teamsMeetingId ?? '';
      const transcripciones = await cliente.listarTranscripciones(workspace, reunionId, solicitud.joinWebUrl);
      if (transcripciones.length === 0) return { estado: 'pendiente' as const, url: null };

      const vtt = await cliente.descargarTranscripcion(workspace, reunionId, transcripciones[0].id, solicitud.joinWebUrl);
      const { folderId } = await carpetaDe(id);
      const item = await cliente.subirArchivo(workspace, folderId, 'transcripcion.vtt', Buffer.from(vtt), 'text/vtt');
      await solicitudes.marcarTranscripcion(id, { status: 'disponible', url: item.url, texto: vtt });
      await auditoria?.registrar({
        actorId: usuario?.id ?? null,
        actorRol: usuario?.rol ?? null,
        entidad: 'solicitud',
        entidadId: id,
        accion: 'transcripcion_procesada',
        datos: { url: item.url },
      });
      const actualizada = solicitud.etapaPlanner === 'Entrevista Agendada'
        ? await solicitudes.marcarReunionRealizada(id, { inicio: null, fin: null })
        : null;
      await avisarSolicitud(
        actualizada ?? solicitud,
        'transcripcion_disponible',
        'Transcripción disponible',
        `${solicitud.candidatoNombre} · ${solicitud.cargo}. La transcripción de la entrevista ya está disponible.`,
        `transcripcion:${id}`,
      );
      return { estado: 'disponible' as const, url: item.url };
    },

    // Procesa el aviso de Graph: descarga el VTT y lo guarda de inmediato.
    async procesarTranscripcionNotificada(onlineMeetingId: string, transcriptId: string) {
      const solicitud = await solicitudes.obtenerPorMeetingId(onlineMeetingId);
      if (!solicitud) {
        console.warn(`Transcripción recibida para una reunión sin solicitud: ${onlineMeetingId}`);
        return;
      }
      if (solicitud.transcriptStatus === 'disponible') return;

      const workspace = await exigirWorkspace();
      const vtt = await cliente.descargarTranscripcion(workspace, onlineMeetingId, transcriptId, solicitud.joinWebUrl);
      const { folderId } = await carpetaDe(solicitud.id);
      const item = await cliente.subirArchivo(workspace, folderId, 'transcripcion.vtt', Buffer.from(vtt), 'text/vtt');
      await solicitudes.marcarTranscripcion(solicitud.id, { status: 'disponible', url: item.url, texto: vtt });
      const actualizada = solicitud.etapaPlanner === 'Entrevista Agendada'
        ? await solicitudes.marcarReunionRealizada(solicitud.id, { inicio: null, fin: null })
        : null;
      await avisarSolicitud(
        actualizada ?? solicitud,
        'transcripcion_disponible',
        'Transcripción disponible',
        `${solicitud.candidatoNombre} · ${solicitud.cargo}. La transcripción de la entrevista ya está disponible.`,
        `transcripcion:${solicitud.id}`,
      );
    },

    // Analiza el VTT con Salmi y genera un Excel con síntesis, fortalezas,
    // brechas y competencias citadas. La IA propone; el evaluador revisa.
    async generarInformeIA(id: string, usuario?: Usuario) {
      const solicitud = await solicitudPropia(id, usuario);
      if (!solicitud.transcriptText) throw new HttpError(409, 'Primero procesa la transcripción de la reunión');
      await solicitudes.marcarInformeIa(id, 'procesando');
      const preguntas = await preguntasEfectivas(solicitud.cargo, solicitud.familia);
      const [textos, evaluacionesLista] = await Promise.all([
        documentos.listarTextos(id),
        evaluaciones.listar(id),
      ]);
      const cvTexto = textos.find((t) => t.tipo === 'cv')?.textoExtraido ?? null;
      const evaluacion = evaluacionesLista.find((e) => e.estado === 'Completada') ?? evaluacionesLista[0] ?? null;

      try {
        const respuesta = await asistente.chat({
          modo: 'informe',
          sesion: id,
          mensaje: [
            'Analiza la transcripción de la entrevista que viene en los documentos del perfil.',
            'Devuelve SOLO JSON válido, sin markdown, con este schema:',
            '{"sintesis":"3-4 frases","fortalezas":[{"texto":"...","cita":"00:00:00 --> 00:00:00"}],',
            '"brechas":[{"texto":"...","cita":"..."}],',
            '"competencias":[{"nombre":"...","evidencia":"...","cita":"..."}],',
            '"preguntas":[{"pregunta":"...","respuesta":"...","cita":"..."}],',
            '"evidencia_insuficiente":["..."],"recomendacion_apuntes":"...","observacion_proceso":["..."]}',
            'No emitas recomendaciones de contratación ni puntajes. Si no hay evidencia, no la inventes: agrégala a evidencia_insuficiente.',
            'Usa las citas con el formato exacto de la transcripción (HH:MM:SS). No inventes tiempos.',
            `Cargo: ${solicitud.cargo}. Familia: ${solicitud.familia}.`,
            `Resultado de la evaluación: ${evaluacion?.resultado ?? 'Pendiente'}. Observaciones: ${evaluacion?.observaciones || 'Sin observaciones'}.`,
            'Responde además, en el arreglo "preguntas" y usando exactamente el mismo texto, cada una de estas preguntas de la pauta:',
            ...preguntas.map((pregunta, i) => `${i + 1}. ${pregunta}`),
            'Si no hay evidencia para una pregunta, escribe "Sin evidencia en la transcripción" en respuesta y deja la cita vacía.',
          ].join('\n'),
          historial: [],
          perfil: {
            candidatoNombre: solicitud.candidatoNombre,
            cargo: solicitud.cargo,
            familiaCargo: solicitud.familia,
            estado: solicitud.estado,
            responsable: solicitud.responsableNombre,
            observaciones: solicitud.observaciones,
            cvTexto: cvTexto ? cvTexto.slice(0, 30000) : null,
            documentos: `Transcripción de la entrevista (VTT):\n${solicitud.transcriptText}`,
          },
        });

        const texto = respuesta.respuesta;
        const inicio = texto.indexOf('{');
        const fin = texto.lastIndexOf('}');
        if (inicio < 0 || fin < inicio) throw new HttpError(502, 'La IA no devolvió un JSON válido');
        let datos: DatosInforme;
        try {
          datos = JSON.parse(texto.slice(inicio, fin + 1)) as DatosInforme;
        } catch {
          throw new HttpError(502, 'La IA devolvió un JSON inválido');
        }
        validarEvidencias(datos, solicitud.transcriptText);

        const libro = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(libro, XLSX.utils.aoa_to_sheet([
          ['Informe de evaluación psicolaboral'],
          ['Candidato', solicitud.candidatoNombre],
          ['Cargo', solicitud.cargo],
          ['Familia', solicitud.familia],
          ['Fecha', new Date().toISOString().slice(0, 10)],
          ['Síntesis', datos.sintesis ?? ''],
          [],
          ['Fortalezas'],
          ...(datos.fortalezas ?? []).map((f) => [f.texto ?? '', f.cita ?? '']),
          [],
          ['Brechas'],
          ...(datos.brechas ?? []).map((b) => [b.texto ?? '', b.cita ?? '']),
          [],
          ['Apuntes para el evaluador', datos.recomendacion_apuntes ?? ''],
          ['Observaciones del proceso', (datos.observacion_proceso ?? []).join(' | ')],
          [],
          ['Evidencia insuficiente'],
          ...(datos.evidencia_insuficiente ?? []).map((e) => [e]),
        ]), 'Resumen');
        XLSX.utils.book_append_sheet(libro, XLSX.utils.aoa_to_sheet([
          ['Competencia', 'Evidencia', 'Cita'],
          ...(datos.competencias ?? []).map((c) => [c.nombre ?? '', c.evidencia ?? '', c.cita ?? '']),
        ]), 'Competencias');
        const porPregunta = new Map(
          (datos.preguntas ?? []).map((p) => [normalizarPregunta(p.pregunta ?? ''), p]),
        );
        const filasPauta = preguntas.map((pregunta) => {
          const respuesta = porPregunta.get(normalizarPregunta(pregunta));
          return [pregunta, respuesta?.respuesta ?? 'Sin evidencia en la transcripción', respuesta?.cita ?? ''];
        });
        const extras = (datos.preguntas ?? []).filter(
          (p) => !preguntas.some((pregunta) => normalizarPregunta(pregunta) === normalizarPregunta(p.pregunta ?? '')),
        );
        XLSX.utils.book_append_sheet(libro, XLSX.utils.aoa_to_sheet([
          ['Pregunta', 'Respuesta', 'Cita'],
          ...filasPauta,
          ...(extras.length ? [[], ['Preguntas adicionales de la IA']] : []),
          ...extras.map((p) => [p.pregunta ?? '', p.respuesta ?? '', p.cita ?? '']),
        ]), 'Preguntas y respuestas');
        const buffer = XLSX.write(libro, { type: 'buffer', bookType: 'xlsx' }) as Buffer;

        const { workspace, folderId } = await carpetaDe(id);
        const nombre = nombreInforme(solicitud.candidatoNombre);
        const mime = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
        const item = await cliente.subirArchivo(workspace, folderId, nombre, buffer, mime);
        await solicitudes.marcarInformeIa(id, 'listo');
        await avisarSolicitud(
          solicitud,
          'informe_ia_listo',
          'Informe IA listo',
          `${solicitud.candidatoNombre} · ${solicitud.cargo}. El informe con la transcripción está listo para revisar.`,
          `informe_ia:${id}`,
        );

        const documento = await documentos.guardar({
          solicitudId: id,
          tipo: 'informe',
          nombreOriginal: nombre,
          mime,
          bytes: buffer.length,
          url: item.url,
          proveedor: 'sharepoint',
          itemId: item.id,
          textoExtraido: null,
          creadoPor: null,
        });
        await auditoria?.registrar({
          actorId: usuario?.id ?? null,
          actorRol: usuario?.rol ?? null,
          entidad: 'solicitud',
          entidadId: id,
          accion: 'informe_ia_generado',
          datos: { documento: documento.nombreOriginal },
        });
        return documento;
      } catch (error) {
        await solicitudes.marcarInformeIa(id, 'error');
        throw error;
      }
    },
  };
}

export type ServicioM365 = ReturnType<typeof crearServicioM365>;
