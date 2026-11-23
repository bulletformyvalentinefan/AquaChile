// Reglas del asistente en el backend: resuelve la solicitud o el candidato,
// arma el perfil autorizado y delega el prompt/LLM al pod interno.
import { noEncontrado } from '../../errores.js';
import type { Candidato } from '../candidatos/candidatos.model.js';
import type { RepoCandidatos } from '../candidatos/candidatos.repository.js';
import type { RepoDocumentos } from '../documentos/documentos.repository.js';
import type { Solicitud } from '../solicitudes/solicitudes.model.js';
import type { RepoSolicitudes } from '../solicitudes/solicitudes.repository.js';
import type { ChatAsistenteRequest, ClienteAsistente } from './asistente.cliente.js';
import type { ChatInterno, ChatPublico } from './asistente.model.js';
import type { ContextoPublico, Conversacion, MensajeConversacion } from './conversaciones.model.js';
import type { RepoConversaciones } from './conversaciones.repository.js';

interface Deps {
  solicitudes: RepoSolicitudes;
  candidatos: RepoCandidatos;
  documentos: RepoDocumentos;
  conversaciones: RepoConversaciones;
  cliente: ClienteAsistente;
}

interface NombreExcluido {
  nombre: string | null;
  etiqueta: string;
}

type Perfil = NonNullable<ChatAsistenteRequest['perfil']>;

interface ContextoResuelto {
  tipo: 'solicitud' | 'candidato' | 'general';
  id: string | null;
  titulo: string;
  perfil?: Perfil;
  nombres: NombreExcluido[];
  publico: ContextoPublico;
}

function escaparRegex(texto: string): string {
  return texto.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

// Incluye apellidos y nombres cortos, sin sustituir fragmentos de otras palabras.
function enmascararNombres(texto: string, nombres: NombreExcluido[]): string {
  let resultado = texto.normalize('NFC');
  for (const { nombre, etiqueta } of nombres) {
    if (!nombre) continue;
    const limpio = nombre.normalize('NFC').trim();
    if (!limpio) continue;
    const variantes = new Set<string>([limpio]);
    for (const parte of limpio.match(/[\p{L}\p{M}]+/gu) ?? []) {
      if ([...parte].length >= 2 && !/^(de|del|la|las|los|el)$/iu.test(parte)) variantes.add(parte);
    }
    const alternativas = [...variantes].sort((a, b) => b.length - a.length).map(escaparRegex).join('|');
    resultado = resultado.replace(
      new RegExp(`(?<![\\p{L}\\p{M}\\p{N}_])(?:${alternativas})(?![\\p{L}\\p{M}\\p{N}_])`, 'giu'),
      etiqueta,
    );
  }
  return resultado;
}

async function perfilDeSolicitud(
  solicitud: Solicitud,
  documentos: RepoDocumentos,
): Promise<{ perfil: Perfil; archivos: string[] }> {
  const [lista, textos] = await Promise.all([
    documentos.listar(solicitud.id),
    documentos.listarTextos(solicitud.id),
  ]);

  const cvTexto = textos.find((t) => t.tipo === 'cv')?.textoExtraido ?? null;
  const archivos = lista.length
    ? lista
        .map((d) => `- ${d.tipo}: ${d.nombreOriginal}${d.url ? ' (enlace externo)' : ` (${Math.max(1, Math.round(d.bytes / 1024))} KB)`}`)
        .join('\n')
    : 'Sin documentos cargados.';
  const otrosTextos = textos
    .filter((t) => t.tipo !== 'cv' && t.textoExtraido)
    .map((t) => `### ${t.tipo}\n${t.textoExtraido}`)
    .join('\n\n');

  return {
    perfil: {
      candidatoNombre: solicitud.candidatoNombre,
      cargo: solicitud.cargo,
      familiaCargo: solicitud.familia,
      estado: solicitud.estado,
      responsable: solicitud.responsableNombre,
      observaciones: solicitud.observaciones,
      cvTexto,
      documentos: `Archivos en la carpeta:\n${archivos}${otrosTextos ? `\n\nTexto de los documentos:\n${otrosTextos}` : ''}`.slice(0, 25000),
    },
    archivos: lista.map((d) => d.nombreOriginal),
  };
}

function perfilDeCandidato(candidato: Candidato): Perfil {
  return {
    candidatoNombre: candidato.nombre,
    cargo: candidato.cargo,
    familiaCargo: candidato.familia,
    estado: null,
    responsable: null,
    observaciones: 'Sin solicitud de evaluación registrada.',
    cvTexto: null,
    documentos: null,
  };
}

function nombresDeSolicitud(solicitud: Solicitud): NombreExcluido[] {
  return [
    { nombre: solicitud.candidatoNombre, etiqueta: '[CANDIDATO]' },
    { nombre: solicitud.responsableNombre, etiqueta: '[RESPONSABLE]' },
  ];
}

const TITULO_GENERAL = 'Conversación general';

function tituloConversacion(nombre: string | null, cargo: string | null): string {
  return [nombre, cargo].filter(Boolean).join(' · ').slice(0, 200) || TITULO_GENERAL;
}

// Primer mensaje del usuario: sirve de título legible para el historial.
function tituloDesdeMensaje(texto: string): string {
  const limpio = texto.replace(/\s+/g, ' ').trim();
  return limpio.length > 80 ? `${limpio.slice(0, 80).trimEnd()}…` : limpio;
}

function contextoGeneral(): ContextoResuelto {
  return {
    tipo: 'general',
    id: null,
    titulo: TITULO_GENERAL,
    nombres: [],
    publico: {
      tipo: 'general',
      id: null,
      etiqueta: 'Sin candidato',
      detalles: [],
      archivos: [],
    },
  };
}

export function crearServicioAsistente({ solicitudes, candidatos, documentos, conversaciones, cliente }: Deps) {
  async function resolverContexto(datos: { solicitudId?: string; candidatoId?: string }): Promise<ContextoResuelto> {
    if (datos.solicitudId) {
      const solicitud = await solicitudes.obtener(datos.solicitudId);
      if (!solicitud) throw noEncontrado('Solicitud');
      const { perfil, archivos } = await perfilDeSolicitud(solicitud, documentos);
      return {
        tipo: 'solicitud',
        id: solicitud.id,
        titulo: tituloConversacion(solicitud.candidatoNombre, solicitud.cargo),
        perfil,
        nombres: nombresDeSolicitud(solicitud),
        publico: {
          tipo: 'solicitud',
          id: solicitud.id,
          etiqueta: `${solicitud.candidatoNombre} · ${solicitud.cargo}`,
          detalles: [
            { etiqueta: 'Cargo', valor: solicitud.cargo },
            { etiqueta: 'Familia', valor: solicitud.familia },
            { etiqueta: 'Estado', valor: solicitud.estado },
            { etiqueta: 'Responsable', valor: solicitud.responsableNombre ?? 'Sin asignar' },
          ],
          archivos,
        },
      };
    }

    if (datos.candidatoId) {
      const solicitud = await solicitudes.obtenerUltimaPorCandidato(datos.candidatoId);
      if (solicitud) {
        const { perfil, archivos } = await perfilDeSolicitud(solicitud, documentos);
        return {
          tipo: 'candidato',
          id: datos.candidatoId,
          titulo: tituloConversacion(solicitud.candidatoNombre, solicitud.cargo),
          perfil,
          nombres: nombresDeSolicitud(solicitud),
          publico: {
            tipo: 'candidato',
            id: datos.candidatoId,
            etiqueta: `${solicitud.candidatoNombre} · ${solicitud.cargo}`,
            detalles: [
              { etiqueta: 'Cargo', valor: solicitud.cargo },
              { etiqueta: 'Familia', valor: solicitud.familia },
              { etiqueta: 'Estado', valor: solicitud.estado },
              { etiqueta: 'Responsable', valor: solicitud.responsableNombre ?? 'Sin asignar' },
            ],
            archivos,
          },
        };
      }

      const candidato = await candidatos.obtener(datos.candidatoId);
      if (!candidato) throw noEncontrado('Candidato');
      return {
        tipo: 'candidato',
        id: candidato.id,
        titulo: tituloConversacion(candidato.nombre, candidato.cargo),
        perfil: perfilDeCandidato(candidato),
        nombres: [{ nombre: candidato.nombre, etiqueta: '[CANDIDATO]' }],
        publico: {
          tipo: 'candidato',
          id: candidato.id,
          etiqueta: `${candidato.nombre} · ${candidato.cargo}`,
          detalles: [
            { etiqueta: 'Cargo', valor: candidato.cargo },
            { etiqueta: 'Familia', valor: candidato.familia },
            { etiqueta: 'Estado', valor: 'Sin solicitud' },
          ],
          archivos: [],
        },
      };
    }

    return contextoGeneral();
  }

  async function contextoDeConversacion(conversacion: Conversacion): Promise<ContextoResuelto> {
    if (conversacion.contextoTipo === 'solicitud' && conversacion.contextoId) {
      return resolverContexto({ solicitudId: conversacion.contextoId });
    }
    if (conversacion.contextoTipo === 'candidato' && conversacion.contextoId) {
      return resolverContexto({ candidatoId: conversacion.contextoId });
    }
    return contextoGeneral();
  }

  async function interno(datos: ChatInterno) {
    const contexto = await resolverContexto(datos);
    const mensaje = enmascararNombres(datos.mensaje, contexto.nombres);
    const historial = datos.historial.map((m) => ({
      ...m,
      texto: enmascararNombres(m.texto, contexto.nombres),
    }));

    return cliente.chat({
      modo: 'interno',
      mensaje,
      historial,
      sesion: datos.solicitudId ?? datos.candidatoId ?? 'interno',
      ...(contexto.perfil ? { perfil: contexto.perfil } : {}),
    });
  }

  async function publico(datos: ChatPublico) {
    return cliente.chat({
      modo: 'publico',
      mensaje: datos.mensaje,
      historial: datos.historial,
    });
  }

  async function listarConversaciones(usuarioId: string): Promise<Conversacion[]> {
    return conversaciones.listar(usuarioId);
  }

  // Vista previa del contexto sin crear la conversación: solo la crea el
  // primer mensaje (o el botón "Nueva Conversación").
  async function previsualizarConversacion(
    usuarioId: string,
    datos: { solicitudId?: string; candidatoId?: string },
  ) {
    const contexto = await resolverContexto(datos);
    const existente = contexto.id
      ? await conversaciones.ultimaPorContexto(usuarioId, contexto.tipo, contexto.id)
      : null;
    return {
      conversacion: existente,
      mensajes: existente ? await conversaciones.mensajes(existente.id) : [],
      contexto: contexto.publico,
    };
  }

  async function crearConversacion(
    usuarioId: string,
    datos: { solicitudId?: string; candidatoId?: string; nueva?: boolean },
  ) {
    const contexto = await resolverContexto(datos);

    if (!datos.nueva) {
      const existente = await conversaciones.ultimaPorContexto(usuarioId, contexto.tipo, contexto.id);
      if (existente) {
        return {
          conversacion: existente,
          mensajes: await conversaciones.mensajes(existente.id),
          contexto: contexto.publico,
        };
      }
    }

    const conversacion = await conversaciones.crear({
      usuarioId,
      titulo: contexto.titulo,
      contextoTipo: contexto.tipo,
      contextoId: contexto.id,
    });
    return { conversacion, mensajes: [], contexto: contexto.publico };
  }

  async function obtenerConversacion(usuarioId: string, id: string) {
    const conversacion = await conversaciones.obtener(id, usuarioId);
    if (!conversacion) throw noEncontrado('Conversación');
    const contexto = await contextoDeConversacion(conversacion);
    return {
      conversacion,
      mensajes: await conversaciones.mensajes(id),
      contexto: contexto.publico,
    };
  }

  async function enviarEnConversacion(
    usuarioId: string,
    id: string,
    texto: string,
  ): Promise<{
    respuesta: string;
    modelo: string;
    aviso?: string;
    bloqueado?: boolean;
    mensajeUsuario: MensajeConversacion;
    mensajeAsistente: MensajeConversacion;
  }> {
    const conversacion = await conversaciones.obtener(id, usuarioId);
    if (!conversacion) throw noEncontrado('Conversación');

    const contexto = await contextoDeConversacion(conversacion);
    const previos = await conversaciones.mensajes(id);
    const historial = previos.slice(-12).map((m) => ({
      rol: m.rol,
      texto: enmascararNombres(m.texto, contexto.nombres),
    }));

    const mensajeUsuario = await conversaciones.agregarMensaje({
      conversacionId: id,
      rol: 'usuario',
      texto,
    });

    // El hilo general nace sin título útil; el primer mensaje lo reemplaza.
    if (
      previos.length === 0 &&
      conversacion.contextoTipo === 'general' &&
      conversacion.titulo === TITULO_GENERAL
    ) {
      await conversaciones.renombrar(id, tituloDesdeMensaje(texto));
    }

    const respuesta = await cliente.chat({
      modo: 'interno',
      mensaje: enmascararNombres(texto, contexto.nombres),
      historial,
      sesion: id,
      ...(contexto.perfil ? { perfil: contexto.perfil } : {}),
    });

    const mensajeAsistente = await conversaciones.agregarMensaje({
      conversacionId: id,
      rol: 'asistente',
      texto: respuesta.respuesta,
      aviso: respuesta.aviso ?? null,
      modelo: respuesta.modelo,
    });
    await conversaciones.tocar(id);

    return { ...respuesta, mensajeUsuario, mensajeAsistente };
  }

  async function archivarConversacion(usuarioId: string, id: string): Promise<void> {
    const archivada = await conversaciones.archivar(id, usuarioId);
    if (!archivada) throw noEncontrado('Conversación');
  }

  return {
    interno,
    publico,
    listarConversaciones,
    crearConversacion,
    previsualizarConversacion,
    obtenerConversacion,
    enviarEnConversacion,
    archivarConversacion,
  };
}

export type ServicioAsistente = ReturnType<typeof crearServicioAsistente>;
