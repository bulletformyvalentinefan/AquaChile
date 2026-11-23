// Endpoints internos de la cola de correos.
import { Router } from 'express';
import type { RequestHandler } from 'express';
import { z } from 'zod';
import { exigirRol } from '../../middleware/sesion.js';
import { filtrosMensajeSchema } from './notificaciones.model.js';
import type { ServicioNotificaciones } from './notificaciones.service.js';

const idSchema = z.uuid();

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
    res.status(202).json({ ok: true });
  });
  return r;
}

export function rutasNotificaciones(servicio: ServicioNotificaciones): Router {
  const listar: RequestHandler = async (req, res) => {
    res.json(await servicio.listar(filtrosMensajeSchema.parse(req.query)));
  };
  const reintentar: RequestHandler = async (req, res) => {
    const id = idSchema.safeParse(req.params.id);
    if (!id.success) {
      res.status(404).json({ error: 'Mensaje no encontrado' });
      return;
    }
    await servicio.reintentar(id.data);
    res.status(202).json({ ok: true });
  };

  const r = Router();
  r.get('/', exigirRol('admin', 'analista', 'evaluador', 'jefatura'), listar);
  r.post('/:id/reenviar', exigirRol('admin', 'analista'), reintentar);
  return r;
}
