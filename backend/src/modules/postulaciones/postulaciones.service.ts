// Reglas de negocio de postulaciones públicas y su paso a revisión interna.
import { randomUUID } from 'node:crypto';
import type { FamiliaCargo } from '../../catalogos.js';
import { config } from '../../config.js';
import { HttpError, noEncontrado } from '../../errores.js';
import type { RepoCandidatos } from '../candidatos/candidatos.repository.js';
import type { ServicioDocumentos } from '../documentos/documentos.service.js';
import type { RepoSolicitudes } from '../solicitudes/solicitudes.repository.js';
import type { ServicioNotificaciones } from '../notificaciones/notificaciones.service.js';
import type { ServicioAvisos } from '../avisos/avisos.service.js';
import type { ServicioAuditoria } from '../auditoria/auditoria.service.js';
import type { RepoS1 } from '../s1/s1.repository.js';
import type { ServicioM365 } from '../m365/m365.service.js';
import type { ServicioPortal } from '../portal/portal.service.js';
import type { RepoUsuarios, Usuario } from '../usuarios/usuarios.repository.js';
import type { FiltrosPostulacion, NuevaPostulacion, Postulacion } from './postulaciones.model.js';
import type { RepoPostulaciones } from './postulaciones.repository.js';
import { verificarTurnstile } from './turnstile.js';

interface Deps {
  postulaciones: RepoPostulaciones;
  candidatos: RepoCandidatos;
  solicitudes: RepoSolicitudes;
  documentos: ServicioDocumentos;
  notificaciones?: ServicioNotificaciones;
  avisos?: ServicioAvisos;
  s1?: RepoS1;
  auditoria?: ServicioAuditoria;
  m365?: Pick<ServicioM365, 'sincronizarSolicitud' | 'encolarMoverCv'>;
  usuarios?: RepoUsuarios;
  portal?: Pick<ServicioPortal, 'crearAcceso'>;
  appUrl?: string;
}

function codigo(id: string): string {
  return id.replace(/-/g, '').slice(0, 8).toUpperCase();
}

function nombreCv(url: string, nombre: string): string {
  try {
    const archivo = decodeURIComponent(new URL(url).pathname.split('/').pop() ?? '');
    return archivo || `CV ${nombre}`;
  } catch {
    return `CV ${nombre}`;
  }
}

// Compara palabras clave sin depender de tildes ni mayúsculas.
function normalizarAts(texto: string): string {
  return texto.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
}

function extractoCv(cv: string | null | undefined, termino: string): string | undefined {
  if (!cv) return undefined;
  const indice = cv.toLowerCase().indexOf(termino.toLowerCase());
  const inicio = indice >= 0 ? Math.max(0, indice - 80) : 0;
  const texto = cv.slice(inicio, inicio + 240).replace(/\s+/g, ' ').trim();
  return texto || undefined;
}

export function crearServicioPostulaciones({ postulaciones, candidatos, solicitudes, documentos, notificaciones, avisos, s1, auditoria, m365, usuarios, portal, appUrl = '' }: Deps) {
  async function obtener(id: string) {
    const postulacion = await postulaciones.obtener(id);
    if (!postulacion) throw noEncontrado('Postulación');
    return postulacion;
  }

  async function actualizar(id: string, estado: Postulacion['estado'], motivoRechazo?: string | null) {
    const actualizada = await postulaciones.actualizar(id, { estado, motivoRechazo });
    if (!actualizada) throw noEncontrado('Postulación');
    return actualizada;
  }

  return {
    async crear(datos: NuevaPostulacion) {
      if (datos.website) return { codigo: codigo(randomUUID()) };
      if (!(await verificarTurnstile(datos.turnstileToken, config.turnstileSecret))) {
        throw new HttpError(400, 'Verificación anti-bot fallida. Recarga la página e intenta de nuevo.');
      }
      if (await postulaciones.existe(datos.correo, datos.requisicionId, datos.cargo)) {
        throw new HttpError(409, datos.requisicionId
          ? 'Ya existe una postulación con ese correo para esta vacante'
          : 'Ya existe una postulación con ese correo para ese cargo');
      }
      let entrada = datos;
      let solicitanteId: string | null = null;
      if (datos.requisicionId && s1) {
        const requisicion = await s1.obtenerRequisicion(datos.requisicionId);
        if (!requisicion || requisicion.estado !== 'publicada') {
          throw new HttpError(409, 'La vacante no está disponible');
        }
        solicitanteId = requisicion.solicitanteId;
        const filtros = requisicion.filtros ?? [];
        const faltantes = filtros.filter((f) => datos.respuestasFiltro[f.id] === undefined);
        if (faltantes.length) {
          throw new HttpError(400, 'Datos inválidos', {
            respuestasFiltro: 'Responde todas las preguntas de la vacante',
          });
        }
        const noCumple = filtros.some(
          (f) => f.excluyente && datos.respuestasFiltro[f.id] !== f.respuestaEsperada,
        );
        entrada = {
          ...datos,
          cargo: requisicion.cargo,
          familia: requisicion.familia as NuevaPostulacion['familia'],
          filtroEstado: filtros.length ? (noCumple ? 'no_cumple' : 'cumple') : 'pendiente',
        };
      }
      const cv = await documentos.subirCvPublico(datos.cv, datos.nombre);
      const postulacion = await postulaciones.crear(entrada, cv);
      await auditoria?.registrar({ entidad: 'postulacion', entidadId: postulacion.id, accion: 'postulacion_creada', datos: { cargo: postulacion.cargo } });
      const codigoRef = codigo(postulacion.id);
      await notificaciones?.encolar({
        plantilla: 'postulacion_recibida',
        destinatario: postulacion.correo,
        postulacionId: postulacion.id,
        datos: { nombre: postulacion.nombre, cargo: postulacion.cargo, codigo: codigoRef },
      });
      await avisos?.crearParaRol('analista', {
        tipo: 'postulacion_nueva',
        titulo: 'Nueva postulación recibida',
        cuerpo: `${postulacion.nombre} postuló a ${postulacion.cargo} (${codigoRef}).`,
        enlace: '/postulaciones',
        clave: `postulacion:${postulacion.id}`,
      });
      if (solicitanteId) {
        // La jefatura solo recibe avisos de sus propias requisiciones.
        await avisos?.crearParaUsuario(solicitanteId, {
          tipo: 'postulacion_nueva',
          titulo: 'Nueva postulación en tu requisición',
          cuerpo: `${postulacion.nombre} postuló a ${postulacion.cargo} (${codigoRef}).`,
          enlace: datos.requisicionId ? `/requisiciones/${datos.requisicionId}` : '/postulaciones',
          clave: `postulacion:${postulacion.id}:jefatura`,
        });
      }
      return { codigo: codigoRef };
    },

    async eliminar(id: string) {
      const postulacion = await obtener(id);
      if (postulacion.solicitudId) {
        throw new HttpError(409, 'La postulación ya generó una solicitud; elimina al candidato desde su ficha');
      }
      await postulaciones.eliminar(id);
    },

    listar: async (filtros: Partial<FiltrosPostulacion>) => {
      const lista = await postulaciones.listar(filtros.estado, filtros);
      const keywords = filtros.keywords ?? [];
      return lista.map(({ cvTexto, ...postulacion }) => {
        const sinTexto = !cvTexto?.trim();
        if (!keywords.length) return { ...postulacion, coincidencias: [], sinTexto };
        const texto = normalizarAts(cvTexto ?? '');
        const coincidencias = keywords.filter((keyword) => texto.includes(normalizarAts(keyword)));
        return {
          ...postulacion,
          coincidencias,
          sinTexto,
          ...(coincidencias[0] ? { extracto: extractoCv(cvTexto, coincidencias[0]) } : {}),
        };
      });
    },

    contar: (estado?: 'Pendiente' | 'Aceptada' | 'Rechazada') => postulaciones.contar(estado),

    // Uso interno del agente: incluye cvTexto para leer el CV de una postulación sin ficha.
    obtenerDetalle: (id: string) => obtener(id),

    async aceptar(id: string, responsableId: string, usuario?: Usuario) {
      const postulacion = await obtener(id);
      if (postulacion.estado !== 'Pendiente') {
        throw new HttpError(409, 'La postulación ya fue revisada');
      }
      // Idempotencia: si una aceptación anterior ya creó la solicitud, se
      // devuelve la misma sin duplicar candidato, solicitud ni carpeta.
      if (postulacion.solicitudId) {
        return { ...postulacion, solicitudId: postulacion.solicitudId };
      }
      // Misma regla que al crear una solicitud: solo evaluadores o admin.
      const responsable = usuarios ? await usuarios.obtener(responsableId) : null;
      if (usuarios && (!responsable || (responsable.rol !== 'evaluador' && responsable.rol !== 'admin'))) {
        throw new HttpError(400, 'Datos inválidos', { responsableId: 'El responsable debe ser un profesional evaluador' });
      }

      let candidato = await candidatos.obtenerPorCorreo(postulacion.correo);
      if (!candidato) {
        candidato = await candidatos.crear({
          nombre: postulacion.nombre,
          correo: postulacion.correo,
          telefono: postulacion.telefono,
          cargo: postulacion.cargo,
          familia: postulacion.familia as FamiliaCargo,
        });
      }

      const cv = await postulaciones.obtenerCv(id);
      const solicitud = await solicitudes.crear({
        candidatoId: candidato.id,
        cargo: postulacion.cargo,
        familia: postulacion.familia as FamiliaCargo,
        responsableId,
        observaciones: [
          'Postulación recibida desde el portal público.',
          cv ? `CV: ${cv.nombre}` : postulacion.cvUrl ? `CV: ${postulacion.cvUrl}` : '',
          postulacion.mensaje ? `Mensaje: ${postulacion.mensaje}` : '',
        ].filter(Boolean).join('\n'),
      });

      await auditoria?.registrar({
        actorId: usuario?.id ?? null,
        actorRol: usuario?.rol ?? null,
        entidad: 'solicitud',
        entidadId: solicitud.id,
        accion: 'solicitud_creada',
        datos: { cargo: solicitud.cargo, origen: 'postulacion', postulacionId: id },
      });

      // La carpeta y el CV se preparan en segundo plano; la aceptación no espera a SharePoint.
      await m365?.sincronizarSolicitud(solicitud.id);
      if (cv) {
        await documentos.registrarCv(solicitud.id, cv);
        await m365?.encolarMoverCv(solicitud.id, cv);
      } else if (postulacion.cvUrl) {
        await documentos.registrarEnlace(solicitud.id, 'cv', nombreCv(postulacion.cvUrl, postulacion.nombre), postulacion.cvUrl, null);
      }

      // Vincula la solicitud y pasa a Aceptada en la misma sentencia, solo si
      // sigue Pendiente. Si otro analista ganó, se devuelve su solicitud.
      const actualizada = await postulaciones.vincularSolicitud(id, solicitud.id);
      if (!actualizada) {
        const actual = await postulaciones.obtener(id);
        if (actual?.solicitudId) return { ...actual, solicitudId: actual.solicitudId };
        throw new HttpError(409, 'La postulación cambió. Recarga antes de aceptarla');
      }

      let enlaceCandidato: string | undefined;
      if (portal) {
        const acceso = await portal.crearAcceso(id);
        enlaceCandidato = appUrl ? `${appUrl.replace(/\/+$/, '')}/mi-postulacion/${acceso.token}` : undefined;
      }

      await auditoria?.registrar({
        actorId: usuario?.id ?? null,
        actorRol: usuario?.rol ?? null,
        entidad: 'postulacion',
        entidadId: id,
        accion: 'postulacion_aceptada',
        datos: { solicitudId: solicitud.id },
      });
      await notificaciones?.encolar({
        plantilla: 'postulacion_aceptada',
        destinatario: postulacion.correo,
        candidatoId: candidato.id,
        solicitudId: solicitud.id,
        postulacionId: postulacion.id,
        datos: { nombre: postulacion.nombre, cargo: postulacion.cargo, enlace: enlaceCandidato },
      });

      // El enlace directo a la solicitud evita buscarla a mano en /solicitudes.
      return { ...actualizada, solicitudId: solicitud.id, enlaceCandidato };
    },

    async rechazar(id: string, motivo?: string, usuario?: Usuario) {
      const postulacion = await obtener(id);
      if (postulacion.estado !== 'Pendiente') {
        throw new HttpError(409, 'La postulación ya fue revisada');
      }
      const actualizada = await actualizar(id, 'Rechazada', motivo);
      await auditoria?.registrar({
        actorId: usuario?.id ?? null,
        actorRol: usuario?.rol ?? null,
        entidad: 'postulacion',
        entidadId: id,
        accion: 'postulacion_rechazada',
        datos: { motivo: motivo ?? '' },
      });
      await notificaciones?.encolar({
        plantilla: 'postulacion_rechazada',
        destinatario: postulacion.correo,
        postulacionId: postulacion.id,
        datos: { nombre: postulacion.nombre, cargo: postulacion.cargo, motivo },
      });
      return actualizada;
    },
  };
}

export type ServicioPostulaciones = ReturnType<typeof crearServicioPostulaciones>;
