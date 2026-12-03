// Reglas de negocio de solicitudes: valida candidato, responsable y transiciones de estado.
import { ETAPAS_PLANNER, type EstadoSolicitud } from '../../catalogos.js';
import { HttpError, noEncontrado } from '../../errores.js';
import type { RepoCandidatos } from '../candidatos/candidatos.repository.js';
import type { RepoEvaluaciones } from '../evaluaciones/evaluaciones.repository.js';
import type { RepoPostulaciones } from '../postulaciones/postulaciones.repository.js';
import type { RepoUsuarios, Usuario } from '../usuarios/usuarios.repository.js';
import type { ServicioNotificaciones } from '../notificaciones/notificaciones.service.js';
import type { ServicioAvisos } from '../avisos/avisos.service.js';
import type { ServicioAuditoria } from '../auditoria/auditoria.service.js';
import type { ServicioM365 } from '../m365/m365.service.js';
import { construirICS } from '../notificaciones/notificaciones.ics.js';
import {
  transicionPermitida,
  type CambiosSolicitud,
  type CierreSolicitud,
  type ContactarCandidato,
  type FiltrosSolicitud,
  type MoverPlanner,
  type NuevaSolicitud,
  type RegistrarEntrevista,
  type SolicitarInformacion,
  type Solicitud,
} from './solicitudes.model.js';
import type { RepoSolicitudes } from './solicitudes.repository.js';

interface Deps {
  solicitudes: RepoSolicitudes;
  candidatos: RepoCandidatos;
  usuarios: RepoUsuarios;
  evaluaciones: RepoEvaluaciones;
  postulaciones?: RepoPostulaciones;
  notificaciones?: ServicioNotificaciones;
  avisos?: ServicioAvisos;
  auditoria?: ServicioAuditoria;
  m365?: Pick<ServicioM365, 'sincronizarSolicitud' | 'moverTareaPlanner' | 'reubicarCarpeta' | 'moverReunionEntrevista' | 'cancelarReunionEntrevista'>;
  // Buzón real que figura como ORGANIZER del .ics.
  organizadorCorreo?: string;
}

export function crearServicioSolicitudes({ solicitudes, candidatos, usuarios, evaluaciones, postulaciones, notificaciones, avisos, auditoria, m365, organizadorCorreo }: Deps) {
  function hoyChile(): string {
    return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Santiago' }).format(new Date());
  }

  async function validarResponsable(responsableId: string | null | undefined) {
    if (!responsableId) return;
    const u = await usuarios.obtener(responsableId);
    if (!u || (u.rol !== 'evaluador' && u.rol !== 'admin')) {
      throw new HttpError(400, 'Datos inválidos', { responsableId: 'El responsable debe ser un profesional evaluador' });
    }
  }

  async function obtener(id: string) {
    const s = await solicitudes.obtener(id);
    if (!s) throw noEncontrado('Solicitud');
    return s;
  }

  async function esDeJefatura(id: string, jefaturaId: string) {
    return solicitudes.esDeJefatura(id, jefaturaId);
  }

  // Cambia la fecha de una entrevista ya agendada: mueve el evento de Teams,
  // sube SEQUENCE y reinicia el recordatorio.
  async function reagendar(actual: Solicitud, fecha: string, hora: string, usuario?: Usuario) {
    try {
      await m365?.moverReunionEntrevista(actual.id, fecha, hora);
    } catch (error) {
      console.warn('No se pudo mover la reunión de Teams:', error instanceof Error ? error.message : error);
    }
    await solicitudes.reagendar(actual.id, fecha, hora);
    const actualizada = await obtener(actual.id);
    const candidato = await candidatos.obtener(actualizada.candidatoId);
    if (!candidato) return;
    const enlace = actualizada.joinWebUrl ?? actualizada.calendarEventUrl;
    await notificaciones?.encolar({
      plantilla: 'entrevista_reagendada',
      destinatario: candidato.correo,
      candidatoId: candidato.id,
      solicitudId: actualizada.id,
      datos: { nombre: candidato.nombre, cargo: actualizada.cargo, fecha, hora, enlace },
      metadata: {
        clave: `v${actualizada.icsSequence}`,
        ics: construirICS({
          solicitudId: actualizada.id,
          secuencia: actualizada.icsSequence,
          fecha,
          hora,
          resumen: `Entrevista AquaChile · ${actualizada.cargo}`,
          descripcion: `Entrevista para el cargo ${actualizada.cargo}.${enlace ? `\nEnlace: ${enlace}` : ''}`,
          ubicacion: enlace,
          asistente: candidato.correo,
          organizador: organizadorCorreo,
        }),
      },
    });
    await auditoria?.registrar({
      actorId: usuario?.id ?? null,
      actorRol: usuario?.rol ?? null,
      entidad: 'solicitud',
      entidadId: actual.id,
      accion: 'entrevista_reagendada',
      datos: { fecha, hora },
    });
  }

  return {
    listar: (filtros: FiltrosSolicitud) => solicitudes.listar(filtros),

    obtener,

    esDeJefatura,

    obtenerUltimaPorCandidato: (candidatoId: string) => solicitudes.obtenerUltimaPorCandidato(candidatoId),

    // Historial de la ficha: quién hizo qué, en orden descendente.
    async eventos(id: string) {
      await obtener(id);
      return auditoria?.listar('solicitud', id) ?? [];
    },

    // shortcut: la carga cuenta hasta 500 solicitudes abiertas; si el volumen
    // supera ese tope, conviene agregar el conteo en SQL.
    async carga() {
      const evaluadores = await usuarios.listar('evaluador');
      const lista = await solicitudes.listar({ limit: 500 });
      const abiertas = lista.filter((s) => s.estado !== 'Finalizada');
      return evaluadores.map((u) => ({
        id: u.id,
        nombre: u.nombre,
        correo: u.correo,
        activas: abiertas.filter((s) => s.responsableId === u.id).length,
      }));
    },

    async asignarMasivo(
      ids: string[],
      datos: { responsableId?: string; rotacion?: boolean },
      usuario: Usuario,
    ) {
      const evaluadores = await usuarios.listar('evaluador');
      const cargas = new Map(
        evaluadores.map((e) => [e.id, 0]),
      );
      const abiertas = (await solicitudes.listar({ limit: 500 })).filter(
        (s) => s.estado !== 'Finalizada' && !ids.includes(s.id),
      );
      for (const s of abiertas) {
        if (s.responsableId && cargas.has(s.responsableId)) {
          cargas.set(s.responsableId, (cargas.get(s.responsableId) ?? 0) + 1);
        }
      }

      const asignadas: { id: string; responsableId: string; responsableNombre: string }[] = [];
      const errores: { id: string; error: string }[] = [];

      for (const id of ids) {
        try {
          const actual = await obtener(id);
          if (actual.estado === 'Finalizada') {
            throw new HttpError(409, 'La solicitud está finalizada');
          }
          const responsable = datos.responsableId
            ? evaluadores.find((e) => e.id === datos.responsableId)
            : [...evaluadores].sort((a, b) => (cargas.get(a.id) ?? 0) - (cargas.get(b.id) ?? 0))[0];
          if (!responsable) throw new HttpError(400, 'No hay evaluadores disponibles');
          await validarResponsable(responsable.id);
          const actualizada = await solicitudes.actualizar(id, { responsableId: responsable.id }, actual);
          if (!actualizada) throw new HttpError(409, 'La solicitud cambió. Recarga antes de asignar');
          if (actualizada.responsableId !== actual.responsableId) {
            await m365?.reubicarCarpeta(id).catch((error) => {
              console.warn('No se pudo mover la carpeta del evaluador:', error instanceof Error ? error.message : error);
            });
          }
          await auditoria?.registrar({
            actorId: usuario.id,
            actorRol: usuario.rol,
            entidad: 'solicitud',
            entidadId: id,
            accion: 'responsable_asignado',
            datos: { responsableId: responsable.id, responsableNombre: responsable.nombre, masivo: true },
          });
          asignadas.push({ id, responsableId: responsable.id, responsableNombre: responsable.nombre });
          cargas.set(responsable.id, (cargas.get(responsable.id) ?? 0) + 1);
          await avisos?.crearParaUsuario(responsable.id, {
            tipo: 'solicitud_asignada',
            titulo: 'Nueva evaluación asignada',
            cuerpo: `Solicitud ${id.slice(0, 8)}`,
            enlace: `/solicitudes/${id}`,
            clave: `solicitud:${id}`,
          });
        } catch (error) {
          errores.push({ id, error: error instanceof Error ? error.message : 'Error desconocido' });
        }
      }

      return { asignadas, errores };
    },

    async crear(datos: NuevaSolicitud, usuario?: Usuario) {
      const candidato = await candidatos.obtener(datos.candidatoId);
      if (!candidato) {
        throw new HttpError(400, 'Datos inválidos', { candidatoId: 'El candidato no existe' });
      }
      await validarResponsable(datos.responsableId);
      const creada = await solicitudes.crear(datos);
      await m365?.sincronizarSolicitud(creada.id);
      await auditoria?.registrar({
        actorId: usuario?.id ?? null,
        actorRol: usuario?.rol ?? null,
        entidad: 'solicitud',
        entidadId: creada.id,
        accion: 'solicitud_creada',
        datos: { cargo: creada.cargo },
      });
      const responsable = datos.responsableId ? await usuarios.obtener(datos.responsableId) : null;
      await notificaciones?.encolar({
        plantilla: 'solicitud_creada',
        destinatario: candidato.correo,
        candidatoId: candidato.id,
        solicitudId: creada.id,
        datos: { nombre: candidato.nombre, cargo: creada.cargo, responsable: responsable?.nombre },
      });
      if (responsable) {
        await notificaciones?.encolar({
          plantilla: 'solicitud_asignada',
          destinatario: responsable.correo,
          candidatoId: candidato.id,
          solicitudId: creada.id,
          datos: { nombre: candidato.nombre, cargo: creada.cargo, responsable: responsable.nombre },
        });
        await avisos?.crearParaUsuario(responsable.id, {
          tipo: 'solicitud_asignada',
          titulo: 'Nueva evaluación asignada',
          cuerpo: `${candidato.nombre} · ${creada.cargo}`,
          enlace: `/solicitudes/${creada.id}`,
          clave: `solicitud:${creada.id}`,
        });
      }
      return creada;
    },

    async actualizar(id: string, cambios: CambiosSolicitud, usuario?: Usuario) {
      const actual = await obtener(id);
      if (actual.estado === 'Finalizada') throw new HttpError(409, 'Una solicitud finalizada no se puede editar');
      if (actual.estado === 'En proceso' && cambios.responsableId === null) {
        throw new HttpError(409, 'Una solicitud en proceso debe conservar un responsable');
      }
      await validarResponsable(cambios.responsableId);
      const actualizada = await solicitudes.actualizar(id, cambios, actual);
      if (!actualizada) throw new HttpError(409, 'La solicitud cambió. Recarga antes de guardar');
      if (actualizada.responsableId !== actual.responsableId) {
        // La carpeta sigue al evaluador; si falla, la reconciliación lo reintenta.
        await m365?.reubicarCarpeta(id).catch((error) => {
          console.warn('No se pudo mover la carpeta del evaluador:', error instanceof Error ? error.message : error);
        });
      }
      await auditoria?.registrar({
        actorId: usuario?.id ?? null,
        actorRol: usuario?.rol ?? null,
        entidad: 'solicitud',
        entidadId: id,
        accion: 'solicitud_actualizada',
        datos: cambios,
      });
      return actualizada;
    },

    async cambiarEstado(id: string, estado: EstadoSolicitud, usuario?: Usuario) {
      const actual = await obtener(id);
      if (estado === 'Finalizada') {
        throw new HttpError(409, 'Para finalizar la solicitud, completa la evaluación y marca el informe como enviado');
      }
      // Un reintento o doble clic no debe convertirse en un error de transición.
      if (actual.estado === estado) return actual;
      // Volver a Pendiente solo tiene sentido antes de avanzar de etapa. Si ya
      // hay entrevista o evaluación, el retroceso se hace desde Planner (admin).
      if (estado === 'Pendiente' && actual.etapaPlanner !== 'Evaluación Recibida') {
        throw new HttpError(409, 'La solicitud ya avanzó de etapa. Usa Planner para retroceder.');
      }
      if (!transicionPermitida(actual.estado, estado)) {
        throw new HttpError(409, `No se puede pasar de "${actual.estado}" a "${estado}"`);
      }
      if (estado === 'En proceso' && !actual.responsableId) {
        throw new HttpError(409, 'Asigna un responsable antes de iniciar la evaluación');
      }
      // Marcar En proceso no agenda la entrevista: la etapa se mueve recién
      // cuando se registra la reunión. Mantiene el Planner alineado.
      const etapaPlanner = estado === 'Pendiente' ? 'Evaluación Recibida' : actual.etapaPlanner;
      const actualizada = await solicitudes.actualizar(id, { estado, etapaPlanner }, actual);
      if (!actualizada) throw new HttpError(409, 'La solicitud cambió. Recarga antes de cambiar el estado');
      await auditoria?.registrar({
        actorId: usuario?.id ?? null,
        actorRol: usuario?.rol ?? null,
        entidad: 'solicitud',
        entidadId: id,
        accion: 'estado_cambiado',
        datos: { estado },
      });
      return actualizada;
    },

    async cerrar(id: string, datos: CierreSolicitud, usuario: Usuario) {
      const actual = await obtener(id);
      if (actual.resultadoProceso) {
        throw new HttpError(409, 'La solicitud ya tiene un resultado de cierre');
      }
      if (datos.resultado === 'Contratado' || datos.resultado === 'Rechazado') {
        const evaluacionesSolicitud = await evaluaciones.listar(id);
        if (!evaluacionesSolicitud.some((e) => e.estado === 'Completada')) {
          throw new HttpError(409, 'Completa la evaluación antes de cerrar con resultado');
        }
      }
      const cerrada = await solicitudes.cerrar(id, datos, usuario.id);
      if (!cerrada) throw new HttpError(409, 'La solicitud ya fue cerrada o cambió');
      await auditoria?.registrar({
        actorId: usuario.id,
        actorRol: usuario.rol,
        entidad: 'solicitud',
        entidadId: id,
        accion: 'solicitud_cerrada',
        datos: { resultado: datos.resultado, motivo: datos.motivo },
      });

      // El resultado negativo también cierra la postulación y avisa al candidato.
      // "Cerrado" es administrativo: no cambia la postulación ni envía correo.
      if (datos.resultado !== 'Contratado' && datos.resultado !== 'Cerrado') {
        await postulaciones?.rechazarPorSolicitud(
          id,
          datos.motivo || `Proceso cerrado: ${datos.resultado}`,
        );
      }
      if (datos.resultado !== 'Cerrado') {
        const candidato = await candidatos.obtener(actual.candidatoId);
        if (candidato) {
          await notificaciones?.encolar({
            plantilla: 'proceso_cerrado',
            destinatario: candidato.correo,
            candidatoId: candidato.id,
            solicitudId: id,
            datos: {
              nombre: candidato.nombre,
              cargo: actual.cargo,
              resultado: datos.resultado,
              motivo: datos.motivo,
            },
            metadata: { clave: `solicitud:${id}:cierre` },
          });
        }
      }
      return cerrada;
    },

    async cerrarMasivo(ids: string[], datos: CierreSolicitud, usuario: Usuario) {
      const cerradas: string[] = [];
      const errores: { id: string; error: string }[] = [];
      for (const id of ids) {
        try {
          await this.cerrar(id, datos, usuario);
          cerradas.push(id);
        } catch (error) {
          errores.push({ id, error: error instanceof Error ? error.message : 'Error desconocido' });
        }
      }
      return { cerradas, errores };
    },

    async moverPlanner(id: string, { etapa, fechaEntrevista }: MoverPlanner, usuario: Usuario) {
      const actual = await obtener(id);
      // Mover la tarjeta no crea la reunión de Teams; para eso está agendar_entrevista.
      const origen = ETAPAS_PLANNER.indexOf(actual.etapaPlanner);
      const destino = ETAPAS_PLANNER.indexOf(etapa);

      if (origen === destino) {
        if (fechaEntrevista === undefined || fechaEntrevista === actual.fechaEntrevista) return actual;
        if (fechaEntrevista && actual.fechaEntrevista && actual.horaEntrevista) {
          await reagendar(actual, fechaEntrevista, actual.horaEntrevista, usuario);
        }
        return actualizarPlanner(actual, etapa, fechaEntrevista, usuario);
      }

      if (etapa === 'Entrevista Realizada') {
        const fecha = fechaEntrevista ?? actual.fechaEntrevista;
        if (fecha && fecha > hoyChile()) {
          throw new HttpError(409, 'La entrevista aún no ha ocurrido; no se puede marcar como realizada');
        }
      }

      if (destino < origen && usuario.rol !== 'admin') {
        throw new HttpError(409, 'Solo un administrador puede retroceder una etapa');
      }
      if (destino > origen + 1 && usuario.rol !== 'admin') {
        throw new HttpError(409, 'Avanza una etapa a la vez');
      }
      if (destino >= 1 && !actual.responsableId) {
        throw new HttpError(409, 'Asigna un responsable antes de mover la solicitud');
      }
      // Agendar o realizar la entrevista exige una fecha; el informe no.
      if ((destino === 1 || destino === 2) && !(fechaEntrevista ?? actual.fechaEntrevista)) {
        throw new HttpError(409, 'Informa la fecha de entrevista antes de agendar');
      }
      if (etapa === 'Informe enviado') {
        const existentes = await evaluaciones.listar(id);
        if (!existentes.some((e) => e.estado === 'Completada')) {
          throw new HttpError(409, 'Completa la evaluación antes de marcar el informe como enviado');
        }
      }

      // El tablero es la vista de Planner: el cambio de bucket se escribe allá.
      await m365?.moverTareaPlanner(id, etapa);
      if (fechaEntrevista && actual.fechaEntrevista && actual.horaEntrevista && fechaEntrevista !== actual.fechaEntrevista) {
        await reagendar(actual, fechaEntrevista, actual.horaEntrevista, usuario);
      }
      return actualizarPlanner(actual, etapa, fechaEntrevista, usuario);
    },

    // Guarda una entrevista agendada fuera de Teams (Google Calendar o solo Planner).
    async registrarEntrevista(id: string, datos: RegistrarEntrevista, usuario?: Usuario) {
      const actual = await obtener(id);
      if (actual.estado === 'Finalizada') throw new HttpError(409, 'Una solicitud finalizada no se puede reagendar');
      if (!actual.responsableId) throw new HttpError(409, 'Asigna un responsable antes de agendar');
      const reagenda = Boolean(actual.fechaEntrevista);
      await solicitudes.marcarEntrevista(id, {
        fechaEntrevista: datos.fecha,
        horaEntrevista: datos.hora,
        calendarioTipo: datos.calendario,
        calendarEventUrl: datos.eventUrl ?? null,
        googleEventId: datos.eventId ?? null,
      });
      await auditoria?.registrar({
        actorId: usuario?.id ?? null,
        actorRol: usuario?.rol ?? null,
        entidad: 'solicitud',
        entidadId: id,
        accion: reagenda ? 'entrevista_reagendada' : 'entrevista_agendada',
        datos: { fecha: datos.fecha, hora: datos.hora, calendario: datos.calendario },
      });
      const actualizada = await obtener(id);
      const candidato = await candidatos.obtener(actualizada.candidatoId);
      const responsable = actualizada.responsableId ? await usuarios.obtener(actualizada.responsableId) : null;
      const enlace = datos.eventUrl ?? null;
      if (candidato) {
        await notificaciones?.encolar({
          plantilla: reagenda ? 'entrevista_reagendada' : 'entrevista_agendada',
          destinatario: candidato.correo,
          candidatoId: candidato.id,
          solicitudId: actualizada.id,
          datos: {
            nombre: candidato.nombre,
            cargo: actualizada.cargo,
            fecha: datos.fecha,
            hora: datos.hora,
            enlace,
            responsable: responsable?.nombre,
          },
          metadata: {
            clave: `v${actualizada.icsSequence}`,
            ics: construirICS({
              solicitudId: actualizada.id,
              secuencia: actualizada.icsSequence,
              fecha: datos.fecha,
              hora: datos.hora,
              resumen: `Entrevista AquaChile · ${actualizada.cargo}`,
              descripcion: `Entrevista para el cargo ${actualizada.cargo}.${enlace ? `\nEnlace: ${enlace}` : ''}`,
              ubicacion: enlace,
              asistente: candidato.correo,
              organizador: organizadorCorreo,
            }),
          },
        });
      }
      if (responsable) {
        await notificaciones?.encolar({
          plantilla: reagenda ? 'entrevista_reagendada' : 'entrevista_agendada',
          destinatario: responsable.correo,
          candidatoId: actualizada.candidatoId,
          solicitudId: actualizada.id,
          datos: {
            nombre: responsable.nombre,
            cargo: actualizada.cargo,
            fecha: datos.fecha,
            hora: datos.hora,
            enlace,
            responsable: responsable.nombre,
          },
          metadata: {
            ics: construirICS({
              solicitudId: actualizada.id,
              secuencia: actualizada.icsSequence,
              fecha: datos.fecha,
              hora: datos.hora,
              resumen: `Entrevista AquaChile · ${actualizada.cargo}`,
              descripcion: `Entrevista para el cargo ${actualizada.cargo}.${enlace ? `\nEnlace: ${enlace}` : ''}`,
              ubicacion: enlace,
              asistente: responsable.correo,
              organizador: organizadorCorreo,
            }),
          },
        });
        await avisos?.crearParaUsuario(responsable.id, {
          tipo: 'entrevista_agendada',
          titulo: reagenda ? 'Entrevista reagendada' : 'Entrevista agendada',
          cuerpo: `${actualizada.cargo} · ${datos.fecha} ${datos.hora}`,
          enlace: `/solicitudes/${actualizada.id}`,
          clave: `entrevista:${actualizada.id}:${datos.fecha}:${datos.hora}`,
        });
      }
      return actualizada;
    },

    // Anula la entrevista: avisa al candidato con un .ics METHOD:CANCEL.
    async cancelarEntrevista(id: string, usuario?: Usuario) {
      const actual = await obtener(id);
      if (!actual.fechaEntrevista || !actual.horaEntrevista) {
        throw new HttpError(409, 'La solicitud no tiene una entrevista agendada');
      }
      const candidato = await candidatos.obtener(actual.candidatoId);
      const enlace = actual.joinWebUrl ?? actual.calendarEventUrl;
      const ics = candidato
        ? construirICS({
            solicitudId: actual.id,
            secuencia: actual.icsSequence + 1,
            metodo: 'CANCEL',
            fecha: actual.fechaEntrevista,
            hora: actual.horaEntrevista,
            resumen: `Entrevista AquaChile · ${actual.cargo}`,
            descripcion: 'Entrevista cancelada por el equipo de reclutamiento.',
            ubicacion: enlace,
            asistente: candidato.correo,
            organizador: organizadorCorreo,
          })
        : null;
      try {
        await m365?.cancelarReunionEntrevista(id);
      } catch (error) {
        console.warn('No se pudo cancelar la reunión de Teams:', error instanceof Error ? error.message : error);
      }
      await solicitudes.cancelarEntrevista(id);
      if (candidato) {
        await notificaciones?.encolar({
          plantilla: 'entrevista_cancelada',
          destinatario: candidato.correo,
          candidatoId: candidato.id,
          solicitudId: actual.id,
          datos: {
            nombre: candidato.nombre,
            cargo: actual.cargo,
            fecha: actual.fechaEntrevista,
            hora: actual.horaEntrevista,
          },
          ...(ics ? { metadata: { clave: `v${actual.icsSequence + 1}`, ics } } : {}),
        });
      }
      await auditoria?.registrar({
        actorId: usuario?.id ?? null,
        actorRol: usuario?.rol ?? null,
        entidad: 'solicitud',
        entidadId: id,
        accion: 'entrevista_cancelada',
        datos: { fecha: actual.fechaEntrevista, hora: actual.horaEntrevista },
      });
      return obtener(id);
    },

    // El analista registra la respuesta del candidato a la invitación.
    async marcarConfirmacion(id: string, confirmacion: Solicitud['confirmacion'], usuario?: Usuario) {
      const actual = await obtener(id);
      if (actual.estado === 'Finalizada') throw new HttpError(409, 'La solicitud está finalizada');
      if (!actual.fechaEntrevista) throw new HttpError(409, 'La entrevista aún no está agendada');
      const actualizada = await solicitudes.marcarConfirmacion(id, confirmacion, actual.confirmacion);
      if (!actualizada) throw new HttpError(409, 'La confirmación cambió. Recarga antes de actualizarla');
      await auditoria?.registrar({
        actorId: usuario?.id ?? null,
        actorRol: usuario?.rol ?? null,
        entidad: 'solicitud',
        entidadId: id,
        accion: 'confirmacion_actualizada',
        datos: { confirmacion },
      });
      return obtener(id);
    },

    // El analista pide antecedentes extra: correo desde documentacion@.
    async solicitarInformacion(id: string, datos: SolicitarInformacion, usuario?: Usuario) {
      const actual = await obtener(id);
      const candidato = await candidatos.obtener(actual.candidatoId);
      if (!candidato) throw noEncontrado('Candidato');
      await notificaciones?.encolar({
        plantilla: 'informacion_adicional',
        destinatario: candidato.correo,
        candidatoId: candidato.id,
        solicitudId: actual.id,
        datos: {
          nombre: candidato.nombre,
          cargo: actual.cargo,
          detalle: datos.detalle,
          documentos: datos.documentos,
        },
      });
      await auditoria?.registrar({
        actorId: usuario?.id ?? null,
        actorRol: usuario?.rol ?? null,
        entidad: 'solicitud',
        entidadId: id,
        accion: 'informacion_solicitada',
        datos: { documentos: datos.documentos },
      });
      return { ok: true };
    },

    // Correo libre al postulante, fuera del estado de la etapa.
    async contactar(id: string, datos: ContactarCandidato, usuario?: Usuario) {
      const actual = await obtener(id);
      const candidato = await candidatos.obtener(actual.candidatoId);
      if (!candidato) throw noEncontrado('Candidato');
      await notificaciones?.encolar({
        plantilla: 'mensaje_candidato',
        destinatario: candidato.correo,
        candidatoId: candidato.id,
        solicitudId: actual.id,
        datos: {
          nombre: candidato.nombre,
          cargo: actual.cargo,
          asunto: datos.asunto,
          mensaje: datos.mensaje,
        },
      });
      await auditoria?.registrar({
        actorId: usuario?.id ?? null,
        actorRol: usuario?.rol ?? null,
        entidad: 'solicitud',
        entidadId: id,
        accion: 'mensaje_enviado',
        datos: { asunto: datos.asunto },
      });
      return { ok: true };
    },
  };

  async function actualizarPlanner(
    actual: Awaited<ReturnType<typeof obtener>>,
    etapa: MoverPlanner['etapa'],
    fechaEntrevista: MoverPlanner['fechaEntrevista'],
    usuario?: Usuario,
  ) {
    const estado: EstadoSolicitud =
      etapa === 'Informe enviado' ? 'Finalizada' : etapa === 'Evaluación Recibida' ? 'Pendiente' : 'En proceso';
    const actualizada = await solicitudes.actualizar(
      actual.id,
      { etapaPlanner: etapa, estado, ...(fechaEntrevista !== undefined ? { fechaEntrevista } : {}) },
      actual,
    );
    if (!actualizada) throw new HttpError(409, 'La solicitud cambió. Recarga antes de moverla');
    await auditoria?.registrar({
      actorId: usuario?.id ?? null,
      actorRol: usuario?.rol ?? null,
      entidad: 'solicitud',
      entidadId: actualizada.id,
      accion: 'planner_movido',
      datos: { etapa, fechaEntrevista: fechaEntrevista ?? null },
    });
    if (etapa === 'Informe enviado') {
      const candidato = await candidatos.obtener(actualizada.candidatoId);
      if (candidato) {
        await notificaciones?.encolar({
          plantilla: 'informe_enviado',
          destinatario: candidato.correo,
          candidatoId: candidato.id,
          solicitudId: actualizada.id,
          datos: { nombre: candidato.nombre, cargo: actualizada.cargo },
        });
      }
      await avisos?.crearParaRol('analista', {
        tipo: 'informe_enviado',
        titulo: 'Informe enviado',
        cuerpo: `${actualizada.cargo} · solicitud ${actualizada.id.slice(0, 8)}`,
        enlace: `/solicitudes/${actualizada.id}`,
        clave: `informe:${actualizada.id}`,
      });
    }
    return actualizada;
  }
}

export type ServicioSolicitudes = ReturnType<typeof crearServicioSolicitudes>;
