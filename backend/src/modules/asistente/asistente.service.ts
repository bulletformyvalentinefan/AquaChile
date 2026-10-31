// Reglas del asistente en el backend: resuelve la solicitud, arma el perfil
// autorizado y delega el prompt/LLM al pod interno.
import { noEncontrado } from '../../errores.js';
import type { RepoSolicitudes } from '../solicitudes/solicitudes.repository.js';
import type { ChatAsistenteRequest, ClienteAsistente } from './asistente.cliente.js';
import type { ChatInterno, ChatPublico } from './asistente.model.js';
import { obtenerCvDemo } from './cvDemo.js';

interface Deps {
  solicitudes: RepoSolicitudes;
  cliente: ClienteAsistente;
  cvDemo?: (solicitudId: string) => string | null;
}

function escaparRegex(texto: string): string {
  return texto.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

// Enmascara el nombre completo y el nombre de pila en el mensaje del usuario.
// El apellido se deja para no romper palabras comunes ("Prueba", "Evaluadora").
function enmascararNombres(texto: string, nombres: Array<{ nombre: string | null; etiqueta: string }>): string {
  let resultado = texto;
  for (const { nombre, etiqueta } of nombres) {
    if (!nombre) continue;
    const limpio = nombre.trim();
    if (!limpio) continue;
    const variantes = new Set<string>([limpio]);
    const primera = limpio.split(/\s+/)[0];
    if (primera && primera.length >= 4) variantes.add(primera);

    for (const variante of [...variantes].sort((a, b) => b.length - a.length)) {
      resultado = resultado.replace(new RegExp(escaparRegex(variante), 'gi'), etiqueta);
    }
  }
  return resultado;
}

export function crearServicioAsistente({ solicitudes, cliente, cvDemo = obtenerCvDemo }: Deps) {
  async function interno(datos: ChatInterno) {
    let perfil: ChatAsistenteRequest['perfil'];
    let mensaje = datos.mensaje;
    let historial = datos.historial;

    if (datos.solicitudId) {
      const solicitud = await solicitudes.obtener(datos.solicitudId);
      if (!solicitud) throw noEncontrado('Solicitud');

      perfil = {
        candidatoNombre: solicitud.candidatoNombre,
        cargo: solicitud.cargo,
        familiaCargo: solicitud.familia,
        estado: solicitud.estado,
        responsable: solicitud.responsableNombre,
        observaciones: solicitud.observaciones,
        cvTexto: cvDemo(solicitud.id),
      };

      const nombres = [
        { nombre: solicitud.candidatoNombre, etiqueta: '[CANDIDATO]' },
        { nombre: solicitud.responsableNombre, etiqueta: '[RESPONSABLE]' },
      ];
      mensaje = enmascararNombres(datos.mensaje, nombres);
      historial = datos.historial.map((m) => ({ ...m, texto: enmascararNombres(m.texto, nombres) }));
    }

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
