// Proveedor de correo: API transaccional de Brevo (HTTP v3). El .ics viaja
// como adjunto y Brevo lo entrega con el remitente del dominio autenticado.
// Sin BREVO_API_KEY el mensaje solo se registra en el log (modo demo).
import type { Mensaje } from './notificaciones.model.js';
import { htmlConLayout } from './notificaciones.layout.js';
import { remitenteDe } from './notificaciones.remitentes.js';

export interface ConfigCorreo {
  apiKey: string;
  dominio: string;
  replyTo: string;
  timeoutMs: number;
}

export interface ProveedorCorreo {
  enviar(mensaje: Mensaje): Promise<{ proveedorId?: string }>;
}

const URL_ENVIO = 'https://api.brevo.com/v3/smtp/email';
const NOMBRE_REMITENTE = 'Reclutamiento AquaChile';

function textoMetadata(mensaje: Mensaje, clave: string): string {
  const valor = mensaje.metadata?.[clave];
  return typeof valor === 'string' ? valor : '';
}

export function crearProveedorCorreo(config: ConfigCorreo): ProveedorCorreo {
  return {
    async enviar(mensaje) {
      if (!config.apiKey) {
        console.info(`[correo:registro] ${mensaje.destinatario} · ${mensaje.asunto}`);
        return {};
      }

      const ics = textoMetadata(mensaje, 'ics');
      const replyTo = textoMetadata(mensaje, 'replyTo') || config.replyTo;
      const respuesta = await fetch(URL_ENVIO, {
        method: 'POST',
        headers: {
          'api-key': config.apiKey,
          'content-type': 'application/json',
          accept: 'application/json',
        },
        body: JSON.stringify({
          sender: {
            name: NOMBRE_REMITENTE,
            email: `${remitenteDe(mensaje.plantilla)}@${config.dominio}`,
          },
          to: [{ email: mensaje.destinatario }],
          subject: mensaje.asunto,
          textContent: mensaje.cuerpo,
          htmlContent: textoMetadata(mensaje, 'html') || htmlConLayout(mensaje.cuerpo),
          ...(replyTo ? { replyTo: { email: replyTo } } : {}),
          ...(ics
            ? { attachment: [{ content: Buffer.from(ics, 'utf8').toString('base64'), name: 'invitacion.ics' }] }
            : {}),
        }),
        signal: AbortSignal.timeout(config.timeoutMs),
      });

      if (!respuesta.ok) {
        const detalle = await respuesta.text().catch(() => '');
        throw new Error(`Brevo ${respuesta.status}${detalle ? `: ${detalle.slice(0, 200)}` : ''}`);
      }

      const datos = (await respuesta.json().catch(() => ({}))) as { messageId?: string };
      return { proveedorId: datos.messageId?.replace(/^<|>$/g, '') };
    },
  };
}
