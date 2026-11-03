// Reglas del asistente en el backend: resuelve la solicitud o el candidato,
// arma el perfil autorizado y delega el prompt/LLM al pod interno.
import { noEncontrado } from '../../errores.js';
import type { Candidato } from '../candidatos/candidatos.model.js';
import type { RepoCandidatos } from '../candidatos/candidatos.repository.js';
import type { Solicitud } from '../solicitudes/solicitudes.model.js';
import type { RepoSolicitudes } from '../solicitudes/solicitudes.repository.js';
import type { ChatAsistenteRequest, ClienteAsistente } from './asistente.cliente.js';
import type { ChatInterno, ChatPublico } from './asistente.model.js';
import { obtenerCvDemo } from './cvDemo.js';

interface Deps {
  solicitudes: RepoSolicitudes;
  candidatos: RepoCandidatos;
  cliente: ClienteAsistente;
  cvDemo?: (solicitudId: string) => string | null;
}

interface NombreExcluido {
  nombre: string | null;
  etiqueta: string;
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

function perfilDeSolicitud(solicitud: Solicitud, cvDemo: (id: string) => string | null): ChatAsistenteRequest['perfil'] {
  return {
    candidatoNombre: solicitud.candidatoNombre,
    cargo: solicitud.cargo,
    familiaCargo: solicitud.familia,
    estado: solicitud.estado,
    responsable: solicitud.responsableNombre,
    observaciones: solicitud.observaciones,
    cvTexto: cvDemo(solicitud.id),
  };
}

function perfilDeCandidato(candidato: Candidato): ChatAsistenteRequest['perfil'] {
  return {
    candidatoNombre: candidato.nombre,
    cargo: candidato.cargo,
    familiaCargo: candidato.familia,
    estado: null,
    responsable: null,
    observaciones: 'Sin solicitud de evaluación registrada.',
    cvTexto: null,
  };
}

function nombresDeSolicitud(solicitud: Solicitud): NombreExcluido[] {
  return [
    { nombre: solicitud.candidatoNombre, etiqueta: '[CANDIDATO]' },
    { nombre: solicitud.responsableNombre, etiqueta: '[RESPONSABLE]' },
  ];
}

export function crearServicioAsistente({ solicitudes, candidatos, cliente, cvDemo = obtenerCvDemo }: Deps) {
  async function interno(datos: ChatInterno) {
    let perfil: ChatAsistenteRequest['perfil'];
    let nombres: NombreExcluido[] = [];

    if (datos.solicitudId) {
      const solicitud = await solicitudes.obtener(datos.solicitudId);
      if (!solicitud) throw noEncontrado('Solicitud');
      perfil = perfilDeSolicitud(solicitud, cvDemo);
      nombres = nombresDeSolicitud(solicitud);
    } else if (datos.candidatoId) {
      const solicitud = await solicitudes.obtenerUltimaPorCandidato(datos.candidatoId);

      if (solicitud) {
        perfil = perfilDeSolicitud(solicitud, cvDemo);
        nombres = nombresDeSolicitud(solicitud);
      } else {
        const candidato = await candidatos.obtener(datos.candidatoId);
        if (!candidato) throw noEncontrado('Candidato');
        perfil = perfilDeCandidato(candidato);
        nombres = [{ nombre: candidato.nombre, etiqueta: '[CANDIDATO]' }];
      }
    }

    const mensaje = nombres.length ? enmascararNombres(datos.mensaje, nombres) : datos.mensaje;
    const historial = nombres.length
      ? datos.historial.map((m) => ({ ...m, texto: enmascararNombres(m.texto, nombres) }))
      : datos.historial;

    return cliente.chat({
      modo: 'interno',
      mensaje,
      historial,
      ...(perfil ? { perfil } : {}),
    });
  }

  async function publico(datos: ChatPublico) {
    return cliente.chat({
      modo: 'publico',
      mensaje: datos.mensaje,
      historial: datos.historial,
    });
  }

  return { interno, publico };
}

export type ServicioAsistente = ReturnType<typeof crearServicioAsistente>;
