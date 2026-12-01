// Endpoints internos de la cola de correos y webhook de Brevo.
import { timingSafeEqual } from 'node:crypto';
import { Router } from 'express';
import type { RequestHandler } from 'express';
import { z } from 'zod';
import { exigirRol } from '../../middleware/sesion.js';
import { filtrosMensajeSchema } from './notificaciones.model.js';
import type { RepoMensajes } from './notificaciones.repository.js';
import type { ServicioNotificaciones } from './notificaciones.service.js';

const idSchema = z.uuid();

// Brevo entrega el evento en snake_case y lo suscribe en camelCase: se
// normaliza a minúsculas sin guiones para aceptar ambos.
const EVENTOS: Record<string, string> = {
  request: 'enviado',
  sent: 'enviado',
  delivered: 'entregado',
  opened: 'abierto',
  uniqueopened: 'abierto',
  click: 'abierto',
  proxyopen: 'abierto',
  uniqueproxyopen: 'abierto',
  hardbounce: 'rebotado',
  softbounce: 'reintento',
  deferred: 'reintento',
  blocked: 'bloqueado',
  spam: 'queja',
  unsubscribed: 'queja',
  invalidemail: 'invalido',
  invalid: 'invalido',
  error: 'error',
};

const BLOQUEA = new Set(['hardbounce', 'invalidemail', 'invalid', 'spam']);

function normalizarEvento(valor: unknown): string {
  return String(valor ?? '').toLowerCase().replace(/-/g, '_').replace(/_/g, '');
}

// El 201 del envío trae el id entre <>; el webhook lo manda sin ellos.
function normalizarMensajeId(valor: unknown): string {
  return String(valor ?? '').trim().replace(/^<|>$/g, '');
}

function tokenValido(recibido: unknown, esperado: string): boolean {
  if (!esperado || typeof recibido !== 'string') return false;
  const a = Buffer.from(recibido);
  const b = Buffer.from(esperado);
  return a.length === b.length && timingSafeEqual(a, b);
}

// Brevo envía aquí los eventos de entrega. Sin token configurado responde 503
// para no aceptar actualizaciones anónimas.
export function rutasWebhookBrevo({ repo, token }: { repo: RepoMensajes; token: string }): Router {
  const r = Router();
  r.post('/', async (req, res) => {
    if (!token) {
      res.status(503).json({ error: 'Webhook no configurado' });
      return;
    }
    if (!tokenValido(req.query.token, token)) {
      res.status(401).json({ error: 'Token inválido' });
      return;
    }
    const eventos = (Array.isArray(req.body) ? req.body : [req.body]) as Record<string, unknown>[];
    for (const evento of eventos) {
      const tipo = normalizarEvento(evento.event);
      const correo = String(evento.email ?? '').trim().toLowerCase();
      const proveedorId = normalizarMensajeId(evento['message-id']);
      if (BLOQUEA.has(tipo) && correo) {
        await repo.bloquear(correo, `${tipo}: ${String(evento.reason ?? '')}`.slice(0, 300));
      }
      const estado = EVENTOS[tipo];
      if (proveedorId && estado) {
        await repo.registrarEntrega(proveedorId, estado, {
          event: String(evento.event ?? ''),
          email: correo,
          reason: evento.reason ?? null,
          ts: evento.ts ?? null,
        });
      }
    }
    res.status(202).json({ ok: true });
  });
  return r;
}

const soporteSchema = z.object({
  nombre: z.string().trim().min(2, { error: 'Ingresa tu nombre' }).max(120),
  correo: z.email({ error: 'Correo inválido' }),
  asunto: z.string().trim().min(3, { error: 'Ingresa un asunto' }).max(120),
  mensaje: z.string().trim().min(10, { error: 'Cuéntanos un poco más' }).max(2000),
  website: z.string().optional(), // honeypot anti-spam
});

// Formulario público de contacto: llega al buzón de soporte con Reply-To de
// quien escribe, así basta responder el correo.
export function rutasSoportePublico({ servicio, destinatario }: { servicio: ServicioNotificaciones; destinatario: string }): Router {
  const r = Router();
  r.post('/', async (req, res) => {
    const datos = soporteSchema.parse(req.body);
    if (datos.website) {
      res.status(202).json({ ok: true });
      return;
    }
    if (!destinatario) {
      res.status(503).json({ error: 'Soporte no configurado' });
      return;
    }
    await servicio.encolar({
      plantilla: 'soporte_solicitud',
      destinatario,
      datos: { nombre: datos.nombre, correo: datos.correo, asunto: datos.asunto, mensaje: datos.mensaje },
      metadata: { replyTo: datos.correo },
    });
    await servicio.encolar({
      plantilla: 'soporte_recibido',
      destinatario: datos.correo,
      datos: { nombre: datos.nombre, asunto: datos.asunto },
    });
    res.status(202).json({ ok: true });
  });
  return r;
}

export function rutasNotificaciones(servicio: ServicioNotificaciones): Router {
  const listar: RequestHandler = async (req, res) => {
    res.json(await servicio.listar(filtrosMensajeSchema.parse(req.query), res.locals.usuario));
  };
  const reintentar: RequestHandler = async (req, res) => {
    const id = idSchema.safeParse(req.params.id);
    if (!id.success) {
      res.status(404).json({ error: 'Mensaje no encontrado' });
      return;
    }
    const reintentado = await servicio.reintentar(id.data);
    if (!reintentado) {
      res.status(409).json({ error: 'Solo se pueden reintentar mensajes con error' });
      return;
    }
    res.status(202).json({ ok: true });
  };
  const resumen: RequestHandler = async (_req, res) => {
    res.json(await servicio.resumen());
  };

  const r = Router();
  r.get('/', exigirRol('admin', 'analista', 'evaluador', 'jefatura'), listar);
  r.get('/resumen', exigirRol('admin', 'analista', 'jefatura'), resumen);
  r.post('/:id/reenviar', exigirRol('admin', 'analista'), reintentar);
  return r;
}
