// Cliente HTTP hacia el pod interno aquachile-asistente.
import { z } from 'zod';
import { HttpError } from '../../errores.js';

export interface MensajeHistorial {
  rol: 'usuario' | 'asistente';
  texto: string;
}

export interface PerfilAsistente {
  candidatoNombre: string | null;
  cargo: string | null;
  familiaCargo: string | null;
  estado: string | null;
  responsable: string | null;
  observaciones: string | null;
  cvTexto: string | null;
}

export interface ChatAsistenteRequest {
  modo: 'publico' | 'interno';
  mensaje: string;
  historial: MensajeHistorial[];
  perfil?: PerfilAsistente;
}

const respuestaSchema = z.object({
  respuesta: z.string(),
  modelo: z.string(),
  aviso: z.string().optional(),
  bloqueado: z.boolean().optional(),
});

export type ChatAsistenteResponse = z.infer<typeof respuestaSchema>;

export interface ClienteAsistente {
  chat(payload: ChatAsistenteRequest): Promise<ChatAsistenteResponse>;
}

export interface OpcionesClienteAsistente {
  url?: string;
  token?: string;
  timeoutMs?: number;
  nodeEnv?: string;
  fetchImpl?: typeof fetch;
}

export function crearClienteAsistente(opciones: OpcionesClienteAsistente = {}): ClienteAsistente {
  const url = (opciones.url ?? '').trim().replace(/\/+$/, '');
  const token = (opciones.token ?? '').trim();
  const timeoutMs = opciones.timeoutMs ?? 15000;
  const nodeEnv = opciones.nodeEnv ?? 'development';
  const fetchImpl = opciones.fetchImpl ?? fetch;

  if (!url) {
    if (nodeEnv !== 'production') {
      return {
        async chat(payload) {
          const perfil = payload.perfil ? ' con contexto de perfil' : '';
          return {
            respuesta:
              `El asistente está en modo local${perfil}. Configura ASISTENTE_URL y levanta el pod ` +
              'aquachile-asistente para obtener respuestas reales.',
            modelo: 'mock-local',
          };
        },
      };
    }
    return {
      async chat() {
        throw new HttpError(503, 'El asistente no está configurado');
      },
    };
  }

  return {
    async chat(payload) {
      let res: Response;
      try {
        res = await fetchImpl(`${url}/chat`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
          },
          body: JSON.stringify(payload),
          signal: AbortSignal.timeout(timeoutMs),
        });
      } catch {
        throw new HttpError(503, 'El asistente no está disponible. Intenta nuevamente.');
      }

      const cuerpo = await res.json().catch(() => null);
      if (!res.ok) {
        const mensaje =
          typeof cuerpo === 'object' && cuerpo !== null && 'error' in cuerpo && typeof cuerpo.error === 'string'
            ? cuerpo.error
            : 'El asistente no está disponible. Intenta nuevamente.';
        throw new HttpError(503, mensaje);
      }

      const validado = respuestaSchema.safeParse(cuerpo);
      if (!validado.success) {
        throw new HttpError(503, 'El asistente devolvió una respuesta inválida');
      }
      return validado.data;
    },
  };
}
