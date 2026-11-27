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
  documentos: string | null;
}

export interface HerramientaAgente {
  nombre: string;
  descripcion: string;
  argumentos: string;
  requiereConfirmacion: boolean;
}

export interface IdentidadAgente {
  nombre: string;
  rol: string;
}

export interface ContextoAgente {
  tipo: string;
  id: string | null;
  etiqueta: string;
  detalles: { etiqueta: string; valor: string }[];
  archivos: string[];
}

export interface ChatAsistenteRequest {
  modo: 'publico' | 'interno' | 'agente' | 'informe';
  mensaje: string;
  historial: MensajeHistorial[];
  perfil?: PerfilAsistente;
  // Identificador estable de la conversación para el enrutamiento del LLM.
  sesion?: string;
  herramientas?: HerramientaAgente[];
  identidad?: IdentidadAgente;
  contexto?: ContextoAgente;
  recordatorios?: string[];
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

// Fallback local de desarrollo: usa el texto que ya llegó del backend para que
// se pueda probar el flujo sin LLM. No reemplaza al pod ni toma decisiones.
function respuestaLocal(payload: ChatAsistenteRequest): string {
  const perfil = payload.perfil;
  if (!perfil) {
    return 'El asistente está en modo local. Configura ASISTENTE_URL y levanta el pod aquachile-asistente para obtener respuestas reales.';
  }

  const limpiar = (texto: string) =>
    texto
      .replace(/[\w.+-]+@[\w-]+\.[\w.]+/g, '[correo]')
      .replace(/https?:\/\/\S+/gi, '[enlace]')
      .replace(/\+?\d[\d\s().-]{7,}\d/g, (m) =>
        m.replace(/\D/g, '').length >= 9 ? '[teléfono]' : m,
      );

  const cv = limpiar(perfil.cvTexto?.trim() ?? '');
  const listaArchivos = perfil.documentos
    ? perfil.documentos
        .split('\n')
        .filter((l) => l.startsWith('- '))
        .map((l) => l.slice(2))
    : [];
  const archivos = listaArchivos.join(', ');
  const cargo = perfil.cargo ?? 'el cargo';
  const pregunta = payload.mensaje.toLowerCase();
  const encabezado = `Contexto: ${[cargo, perfil.estado].filter(Boolean).join(' · ')}.`;

  const preguntas = [
    `¿Qué experiencia concreta tienes para ${cargo}?`,
    'Cuéntame una situación difícil que resolviste en tu trabajo anterior.',
    '¿Cómo trabajas en equipo y cómo manejas un desacuerdo?',
    '¿Qué haces para cuidar la seguridad en tu puesto?',
    `¿Qué conocimiento técnico de ${cargo} te gustaría reforzar?`,
    '¿Por qué te interesa esta oportunidad y qué disponibilidad tienes?',
  ];

  if (/pregunta|entrevista/.test(pregunta)) {
    return [
      'Modo local de prueba (sin LLM).',
      encabezado,
      listaArchivos.length ? `Archivos: ${archivos}.` : 'Sin archivos cargados.',
      '',
      'Preguntas sugeridas',
      ...preguntas.map((p, i) => `${i + 1}. ${p}`),
    ].join('\n');
  }

  if (/documento|archivo|carpeta/.test(pregunta)) {
    return [
      'Modo local de prueba (sin LLM).',
      encabezado,
      '',
      'Archivos de la carpeta:',
      ...(listaArchivos.length ? listaArchivos.map((a) => `- ${a}`) : ['Sin archivos cargados.']),
      '',
      cv ? 'El CV tiene texto extraído y puedo resumirlo o usarlo para preparar preguntas.' : 'El CV no tiene texto extraído.',
    ].join('\n');
  }

  if (/brecha|falta|mejorar/.test(pregunta)) {
    return [
      'Modo local de prueba (sin LLM).',
      encabezado,
      '',
      'Brechas a explorar',
      `- Verificar experiencia concreta para ${cargo}.`,
      '- Profundizar en certificaciones o cursos relevantes.',
      '- Confirmar disponibilidad, condiciones y expectativas.',
      listaArchivos.length ? `- Revisar los archivos: ${archivos}.` : '',
    ]
      .filter(Boolean)
      .join('\n');
  }

  if (cv) {
    return [
      'Modo local de prueba (sin LLM).',
      encabezado,
      '',
      'Resumen del CV (texto extraído)',
      cv.slice(0, 900) + (cv.length > 900 ? '…' : ''),
      '',
      listaArchivos.length ? `Archivos: ${archivos}.` : '',
    ]
      .filter(Boolean)
      .join('\n');
  }

  return [
    'Modo local de prueba (sin LLM).',
    encabezado,
    listaArchivos.length ? `Archivos: ${archivos}.` : 'Sin archivos cargados.',
    '',
    'El CV no tiene texto extraído. Preguntas sugeridas',
    ...preguntas.slice(0, 3).map((p, i) => `${i + 1}. ${p}`),
  ].join('\n');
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
          return {
            respuesta: respuestaLocal(payload),
            modelo: 'mock-local',
            aviso: 'Respuesta local de prueba. Configura ASISTENTE_URL para usar el modelo real.',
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
      let res: Response | null = null;
      // Un corte de red o un 502/503 transitorio del pod no debe terminar en
      // "Asistente no disponible" sin reintentar una vez.
      for (let intento = 0; intento < 2 && !res; intento += 1) {
        try {
          const respuesta = await fetchImpl(`${url}/chat`, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              ...(token ? { Authorization: `Bearer ${token}` } : {}),
            },
            body: JSON.stringify(payload),
            signal: AbortSignal.timeout(timeoutMs),
          });
          if ([502, 503, 504].includes(respuesta.status) && intento === 0) {
            await new Promise((seguir) => setTimeout(seguir, 250));
            continue;
          }
          res = respuesta;
        } catch {
          if (intento === 0) {
            await new Promise((seguir) => setTimeout(seguir, 250));
            continue;
          }
        }
      }
      if (!res) throw new HttpError(503, 'El asistente no está disponible. Intenta nuevamente.');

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
