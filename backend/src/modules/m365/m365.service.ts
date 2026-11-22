// Reglas de la integración M365: configuración, lecturas y sincronización.
import { HttpError, noEncontrado } from '../../errores.js';
import * as XLSX from 'xlsx';
import {
  normalizarRuta,
  rangoReuniones,
  type ClienteM365,
  type DatosWorkspaceM365,
  type ItemDrive,
  type NuevoProceso,
  type WorkspaceM365,
} from './m365.model.js';
import { PREGUNTAS_POR_FAMILIA } from './familias-preguntas.js';
import type { RepoM365 } from './m365.repository.js';
import type { RepoOutbox } from './outbox.repository.js';
import type { RepoSolicitudes } from '../solicitudes/solicitudes.repository.js';
import type { RepoCandidatos } from '../candidatos/candidatos.repository.js';
import type { RepoDocumentos } from '../documentos/documentos.repository.js';
import type { RepoEvaluaciones } from '../evaluaciones/evaluaciones.repository.js';
import type { ClienteAsistente } from '../asistente/asistente.cliente.js';
import type { RepoUsuarios } from '../usuarios/usuarios.repository.js';
import type { ServicioNotificaciones } from '../notificaciones/notificaciones.service.js';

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
  usuarios?: RepoUsuarios;
  credencialesConfiguradas: boolean;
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

// Año / Mes / Nombre - Cargo. La fecha de la solicitud manda; si falta, hoy.
// El tablero de reclutamiento solo muestra estas tres etapas.
const ETAPAS_TABLERO = ['Evaluación Recibida', 'Entrevista Agendada', 'Entrevista Realizada'] as const;
type EtapaTablero = (typeof ETAPAS_TABLERO)[number];

function esEtapaTablero(valor: string): valor is EtapaTablero {
  return (ETAPAS_TABLERO as readonly string[]).includes(valor);
}

function rutaCarpeta(solicitud: { candidatoNombre: string; cargo: string; fechaSolicitud: string | null }): string[] {
  const fecha = solicitud.fechaSolicitud ?? new Date().toISOString().slice(0, 10);
  const [anio, mes] = fecha.split('-');
  const nombre = `${solicitud.candidatoNombre} - ${solicitud.cargo}`.replace(/[\\/]/g, '-');
  return [anio, mes, nombre];
}

export function crearServicioM365({ repo, outbox, solicitudes, candidatos, documentos, evaluaciones, cliente, asistente, notificaciones, usuarios, credencialesConfiguradas }: Deps) {
  async function exigirWorkspace(): Promise<WorkspaceM365> {
    const workspace = await repo.obtener();
    if (!workspace) {
      throw new HttpError(409, 'Configura el workspace de Microsoft 365 antes de consultar datos');
    }
    return workspace;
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

  // Copia una solicitud local a la lista Procesos de SharePoint si aún no existe.
  async function asegurarProceso(solicitudId: string): Promise<void> {
    const workspace = await repo.obtener();
    if (!workspace) return;
    try {
      const existentes = await cliente.listarProcesos(workspace);
      if (existentes.some((p) => p.uuid === solicitudId)) return;
      const solicitud = await solicitudes.obtener(solicitudId);
      if (!solicitud) return;
      const candidato = await candidatos.obtener(solicitud.candidatoId);
      if (!candidato) return;
      const datos: NuevoProceso = {
        uuid: solicitud.id,
        candidatoId: solicitud.candidatoId,
        candidatoNombre: solicitud.candidatoNombre,
        correo: candidato.correo,
        telefono: candidato.telefono,
        cargo: solicitud.cargo,
        familia: solicitud.familia,
        fechaSolicitud: solicitud.fechaSolicitud,
        estado: solicitud.estado,
        etapaPlanner: solicitud.etapaPlanner,
        fechaEntrevista: solicitud.fechaEntrevista,
        horaEntrevista: solicitud.horaEntrevista,
        teamsMeetingId: solicitud.teamsMeetingId,
        joinWebUrl: solicitud.joinWebUrl,
        transcriptStatus: solicitud.transcriptStatus,
        responsableId: solicitud.responsableId,
        responsableNombre: solicitud.responsableNombre,
        observaciones: solicitud.observaciones,
        sharepointFolderId: solicitud.sharepointFolderId,
        sharepointFolderUrl: solicitud.sharepointFolderUrl,
        plannerTaskId: solicitud.plannerTaskId,
        informeIaEstado: solicitud.informeIaEstado,
        puntaje: null,
        categoria: solicitud.categoria,
      };
      await cliente.crearProceso(workspace, datos);
    } catch (error) {
      console.error('Proceso SharePoint:', error instanceof Error ? error.message : error);
    }
  }

  async function actualizarProceso(solicitudId: string, datos: Partial<NuevoProceso>): Promise<void> {
    const workspace = await repo.obtener();
    if (!workspace) return;
    try {
      const existentes = await cliente.listarProcesos(workspace);
      const proceso = existentes.find((p) => p.uuid === solicitudId);
      if (proceso) await cliente.actualizarProceso(workspace, proceso.itemId, datos);
    } catch (error) {
      console.error('Proceso SharePoint:', error instanceof Error ? error.message : error);
    }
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
      await asegurarProceso(id);
      return { carpeta, tarea };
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
        } else {
          await asegurarProceso(solicitud.id);
        }
      }
      return cambios;
    },

    // Tablero real de Planner: buckets + tareas vinculadas a la lista de procesos.
    async tablero() {
      const workspace = await exigirWorkspace();
      if (!workspace.plannerPlanId) throw new HttpError(409, 'Configura el plan de Planner');
      const [buckets, tareas, procesos] = await Promise.all([
        cliente.listarBuckets(workspace),
        cliente.listarTareas(workspace),
        cliente.listarProcesos(workspace),
      ]);
      const porTarea = new Map(procesos.filter((p) => p.plannerTaskId).map((p) => [p.plannerTaskId!, p]));
      const porNombre = new Map(buckets.map((b) => [b.name, b]));
      const columnas = ETAPAS_TABLERO.map((nombre) => ({
        id: porNombre.get(nombre)?.id ?? nombre,
        nombre,
      }));
      const idColumna = new Map(columnas.map((c) => [c.nombre, c.id]));
      const vinculadas = tareas
        .filter((tarea) => porTarea.has(tarea.id))
        .map((tarea) => {
          const proceso = porTarea.get(tarea.id)!;
          const nombre = tarea.bucketNombre === 'Informe enviado' ? 'Entrevista Realizada' : tarea.bucketNombre;
          if (!esEtapaTablero(nombre)) return null;
          return {
            ...tarea,
            bucketId: idColumna.get(nombre) ?? nombre,
            bucketNombre: nombre,
            url: urlTarea(workspace, tarea.id),
            solicitudId: proceso.uuid,
            procesoId: proceso.itemId,
            candidatoNombre: proceso.candidatoNombre,
            cargo: proceso.cargo,
            familia: proceso.familia,
            estado: proceso.estado,
            etapaPlanner: nombre,
            sharepointFolderUrl: proceso.sharepointFolderUrl,
            fechaEntrevista: proceso.fechaEntrevista,
            horaEntrevista: proceso.horaEntrevista,
            joinWebUrl: proceso.joinWebUrl,
            transcriptStatus: proceso.transcriptStatus,
            informeIaEstado: proceso.informeIaEstado,
            responsableId: proceso.responsableId,
            responsableNombre: proceso.responsableNombre,
          };
        })
        .filter((tarea): tarea is NonNullable<typeof tarea> => tarea !== null);
      return { buckets: columnas, tareas: vinculadas };
    },

    // Archivos reales de SharePoint, enriquecidos con la lista de procesos.
    async archivos(ruta: string) {
      const workspace = await exigirWorkspace();
      const [items, procesos] = await Promise.all([
        cliente.listarItems(workspace, normalizarRuta(ruta)),
        cliente.listarProcesos(workspace),
      ]);
      const porCarpeta = new Map(
        procesos.filter((p) => p.sharepointFolderId).map((p) => [p.sharepointFolderId!, p]),
      );
      return items.map((item: ItemDrive) => {
        const proceso = porCarpeta.get(item.id);
        return {
          ...item,
          solicitud: proceso
            ? {
                id: proceso.uuid,
                candidatoNombre: proceso.candidatoNombre,
                cargo: proceso.cargo,
                familia: proceso.familia,
                estado: proceso.estado,
                etapaPlanner: proceso.etapaPlanner,
                informeIaEstado: proceso.informeIaEstado,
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
      const estado = etapa === 'Informe enviado' ? 'Finalizada' : etapa === 'Evaluación Recibida' ? 'Pendiente' : 'En proceso';
      await actualizarProceso(id, { etapaPlanner: etapa, estado });
      return true;
    },

    // Encuela el envío del informe al correo del candidato.
    async enviarCorreoSolicitud(id: string) {
      const solicitud = await solicitudes.obtener(id);
      if (!solicitud) throw noEncontrado('Solicitud');
      const candidato = await candidatos.obtener(solicitud.candidatoId);
      if (!candidato) throw noEncontrado('Candidato');
      return outbox.encolar(id, 'enviar_correo', {
        para: candidato.correo,
        asunto: `Informe de selección — ${solicitud.cargo}`,
        cuerpo: `Hola ${candidato.nombre}, tu informe de selección para ${solicitud.cargo} está listo.`,
      });
    },

    // Agenda la entrevista: crea el evento de Teams, guarda el enlace y encola
    // la carpeta de SharePoint y la tarea de Planner.
    async agendar(id: string, fecha: string, hora: string, organizador?: string) {
      const solicitud = await solicitudes.obtener(id);
      if (!solicitud) throw noEncontrado('Solicitud');
      const candidato = await candidatos.obtener(solicitud.candidatoId);
      if (!candidato) throw noEncontrado('Candidato');

      const workspace = await exigirWorkspace();
      const fin = finEntrevista(fecha, hora);
      const datosReunion = {
        asunto: `Entrevista - ${solicitud.candidatoNombre} - ${solicitud.cargo}`,
        inicio: `${fecha}T${hora}:00`,
        fin: `${fin.fecha}T${fin.hora}:00`,
        invitados: [candidato.correo],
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

      await solicitudes.marcarReunion(id, {
        fechaEntrevista: fecha,
        horaEntrevista: hora,
        teamsMeetingId: reunion.id,
        joinWebUrl: reunion.joinUrl,
      });
      await actualizarProceso(id, {
        etapaPlanner: 'Entrevista Agendada',
        estado: 'En proceso',
        fechaEntrevista: fecha,
        horaEntrevista: hora,
        teamsMeetingId: reunion.id,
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
          });
        }
      }

      return { solicitud: await solicitudes.obtener(id), joinWebUrl: reunion.joinUrl };
    },

    // Worker automático: busca transcripciones nuevas y genera el informe IA.
    async procesarPendientes() {
      const lista = await solicitudes.listar({ limit: 500 });
      let procesadas = 0;
      for (const solicitud of lista) {
        if (!solicitud.teamsMeetingId) continue;
        if (solicitud.transcriptStatus === 'pendiente') {
          try {
            const resultado = await this.procesarTranscripcion(solicitud.id);
            if (resultado.estado === 'pendiente') continue;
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
    async generarInforme(id: string) {
      const solicitud = await solicitudes.obtener(id);
      if (!solicitud) throw noEncontrado('Solicitud');
      const lista = await evaluaciones.listar(id);
      const evaluacion = lista.find((e) => e.estado === 'Completada') ?? lista[0] ?? null;
      const preguntas = PREGUNTAS_POR_FAMILIA[solicitud.familia] ?? [];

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
      const nombre = `Informe - ${solicitud.candidatoNombre}.xlsx`;
      const mime = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
      const item = await cliente.subirArchivo(workspace, folderId, nombre, buffer, mime);

      return documentos.guardar({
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
    },

    // Descarga la transcripción VTT de la reunión de Teams y la guarda en la
    // carpeta de SharePoint. Si aún no está lista, deja el estado pendiente.
    async procesarTranscripcion(id: string) {
      const solicitud = await solicitudes.obtener(id);
      if (!solicitud) throw noEncontrado('Solicitud');
      if (!solicitud.teamsMeetingId) throw new HttpError(409, 'La solicitud no tiene reunión de Teams');
      const workspace = await exigirWorkspace();

      const transcripciones = await cliente.listarTranscripciones(workspace, solicitud.teamsMeetingId);
      if (transcripciones.length === 0) return { estado: 'pendiente' as const, url: null };

      const vtt = await cliente.descargarTranscripcion(workspace, solicitud.teamsMeetingId, transcripciones[0].id);
      const { folderId } = await carpetaDe(id);
      const item = await cliente.subirArchivo(workspace, folderId, 'transcripcion.vtt', Buffer.from(vtt), 'text/vtt');
      await solicitudes.marcarTranscripcion(id, { status: 'disponible', url: item.url, texto: vtt });
      await actualizarProceso(id, { transcriptStatus: 'disponible' });
      return { estado: 'disponible' as const, url: item.url };
    },

    // Analiza el VTT con Salmi y genera un Excel con síntesis, fortalezas,
    // brechas y competencias citadas. La IA propone; el evaluador revisa.
    async generarInformeIA(id: string) {
      const solicitud = await solicitudes.obtener(id);
      if (!solicitud) throw noEncontrado('Solicitud');
      if (!solicitud.transcriptText) throw new HttpError(409, 'Primero procesa la transcripción de la reunión');
      await solicitudes.marcarInformeIa(id, 'procesando');

      const respuesta = await asistente.chat({
        modo: 'interno',
        mensaje: [
          'Analiza la transcripción de esta entrevista psicolaboral.',
          'Devuelve SOLO JSON válido, sin markdown, con este schema:',
          '{"sintesis":"3-4 frases","fortalezas":[{"texto":"...","cita":"00:00:00 --> 00:00:00"}],',
          '"brechas":[{"texto":"...","cita":"..."}],',
          '"competencias":[{"nombre":"...","escala_1_5":4,"justificacion":"...","cita":"..."}],',
          '"preguntas":[{"pregunta":"...","respuesta":"...","cita":"..."}],',
          '"ajuste_cargo":"ALTO|MEDIO|BAJO","categoria_sugerida":"Recomendado|Recomendado con observaciones|No recomendado",',
          '"evidencia_insuficiente":["..."]}',
          'Si no hay evidencia para una afirmación, no la inventes: agrégala a evidencia_insuficiente.',
          `Cargo: ${solicitud.cargo}. Familia: ${solicitud.familia}.`,
          'Transcripción VTT:',
          solicitud.transcriptText,
        ].join('\n'),
        historial: [],
      });

      const texto = respuesta.respuesta;
      const inicio = texto.indexOf('{');
      const fin = texto.lastIndexOf('}');
      if (inicio < 0 || fin < inicio) throw new HttpError(502, 'La IA no devolvió un JSON válido');
      let datos: {
        sintesis?: string; fortalezas?: Array<{ texto?: string; cita?: string }>;
        brechas?: Array<{ texto?: string; cita?: string }>;
        competencias?: Array<{ nombre?: string; escala_1_5?: number; justificacion?: string; cita?: string }>;
        preguntas?: Array<{ pregunta?: string; respuesta?: string; cita?: string }>;
        ajuste_cargo?: string; categoria_sugerida?: string; evidencia_insuficiente?: string[];
      };
      try {
        datos = JSON.parse(texto.slice(inicio, fin + 1));
      } catch {
        throw new HttpError(502, 'La IA devolvió un JSON inválido');
      }

      const preguntas = PREGUNTAS_POR_FAMILIA[solicitud.familia] ?? [];
      const libro = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(libro, XLSX.utils.aoa_to_sheet([
        ['Informe de evaluación psicolaboral'],
        ['Candidato', solicitud.candidatoNombre],
        ['Cargo', solicitud.cargo],
        ['Familia', solicitud.familia],
        ['Fecha', new Date().toISOString().slice(0, 10)],
        ['Síntesis', datos.sintesis ?? ''],
        ['Ajuste al cargo', datos.ajuste_cargo ?? ''],
        ['Categoría sugerida', datos.categoria_sugerida ?? ''],
        [],
        ['Fortalezas'],
        ...(datos.fortalezas ?? []).map((f) => [f.texto ?? '', f.cita ?? '']),
        [],
        ['Brechas'],
        ...(datos.brechas ?? []).map((b) => [b.texto ?? '', b.cita ?? '']),
        [],
        ['Evidencia insuficiente'],
        ...(datos.evidencia_insuficiente ?? []).map((e) => [e]),
      ]), 'Resumen');
      XLSX.utils.book_append_sheet(libro, XLSX.utils.aoa_to_sheet([
        ['Competencia', 'Escala 1-5', 'Justificación', 'Cita'],
        ...(datos.competencias ?? []).map((c) => [c.nombre ?? '', c.escala_1_5 ?? '', c.justificacion ?? '', c.cita ?? '']),
      ]), 'Puntajes');
      XLSX.utils.book_append_sheet(libro, XLSX.utils.aoa_to_sheet([
        ['Pregunta', 'Respuesta', 'Cita'],
        ...(datos.preguntas ?? []).map((p) => [p.pregunta ?? '', p.respuesta ?? '', p.cita ?? '']),
        [],
        ...preguntas.map((pregunta) => [pregunta, '', '']),
      ]), 'Preguntas y respuestas');
      const buffer = XLSX.write(libro, { type: 'buffer', bookType: 'xlsx' }) as Buffer;

      const { workspace, folderId } = await carpetaDe(id);
      const nombre = `Informe - ${solicitud.candidatoNombre}.xlsx`;
      const mime = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
      const item = await cliente.subirArchivo(workspace, folderId, nombre, buffer, mime);
      await solicitudes.marcarInformeIa(id, 'listo');
      await actualizarProceso(id, { informeIaEstado: 'listo', categoria: datos.categoria_sugerida ?? null });

      return documentos.guardar({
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
    },
  };
}

export type ServicioM365 = ReturnType<typeof crearServicioM365>;
