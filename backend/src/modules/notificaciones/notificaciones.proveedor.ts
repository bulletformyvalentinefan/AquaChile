// Proveedor HTTP de correo. Habla con Maddy + smtp2http en /send.
// Sin MAIL_API_URL el mensaje solo se registra en el log (modo demo).
import type { Mensaje } from './notificaciones.model.js';

export interface ConfigCorreo {
  url: string;
  token: string;
  remitente: string;
  timeoutMs: number;
}

export interface ProveedorCorreo {
  enviar(mensaje: Mensaje): Promise<void>;
}

function urlEnvio(base: string): string {
  const url = new URL(base);
  if (!url.pathname.endsWith('/send')) {
    url.pathname = `${url.pathname.replace(/\/+$/, '')}/send`;
  }
  return url.toString();
}

export function crearProveedorCorreo(config: ConfigCorreo): ProveedorCorreo {
  return {
    async enviar(mensaje) {
      if (!config.url) {
        console.info(`[correo:registro] ${mensaje.destinatario} · ${mensaje.asunto}`);
        return;
      }
      const respuesta = await fetch(urlEnvio(config.url), {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          ...(config.token ? { authorization: `Bearer ${config.token}` } : {}),
        },
        body: JSON.stringify({
          from: config.remitente,
          to: [mensaje.destinatario],
          subject: mensaje.asunto,
          text: mensaje.cuerpo,
        }),
        signal: AbortSignal.timeout(config.timeoutMs),
      });
      if (!respuesta.ok) {
        const detalle = await respuesta.text().catch(() => '');
        throw new Error(`Correo HTTP ${respuesta.status}${detalle ? `: ${detalle.slice(0, 200)}` : ''}`);
      }
    },
  };
}
