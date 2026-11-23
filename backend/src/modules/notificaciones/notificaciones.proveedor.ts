// Proveedor de correo: API transaccional de Brevo (HTTP v3). El .ics viaja
// como adjunto y Brevo lo entrega con el remitente del dominio autenticado.
// Sin BREVO_API_KEY el mensaje solo se registra en el log (modo demo).
import type { Mensaje } from './notificaciones.model.js';
import { remitenteDe } from './notificaciones.remitentes.js';

export interface ConfigCorreo {
  apiKey: string;
  dominio: string;
  replyTo: string;
  timeoutMs: number;
}

export interface ProveedorCorreo {
  enviar(mensaje: Mensaje): Promise<void>;
}

// El servicio decide con esto si conviene reintentar o marcar el error de inmediato.
export interface ErrorEnvio extends Error {
  reintentable: boolean;
}

function errorEnvio(mensaje: string, reintentable: boolean, causa?: unknown): ErrorEnvio {
  const error = new Error(mensaje) as ErrorEnvio;
  error.reintentable = reintentable;
  if (causa !== undefined) (error as Error & { cause?: unknown }).cause = causa;
  return error;
}

const URL_ENVIO = 'https://api.brevo.com/v3/smtp/email';
const NOMBRE_REMITENTE = 'Reclutamiento AquaChile';

function escapar(texto: string): string {
  return texto.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function htmlDe(texto: string): string {
  const parrafos = texto
    .split(/\n{2,}/)
    .map((bloque) => `<p style="margin:0 0 12px">${bloque.split('\n').map(escapar).join('<br>')}</p>`)
    .join('');
  return [
    '<!doctype html><html lang="es"><body style="margin:0;padding:24px;background:#f5f7f9;',
    'font-family:Arial,Helvetica,sans-serif;color:#1f2933">',
    '<div style="max-width:560px;margin:0 auto;background:#ffffff;border-radius:8px;padding:24px">',
    '<h2 style="margin:0 0 16px;font-size:18px;color:#0b5f8a">AquaChile · Reclutamiento</h2>',
    parrafos,
    '</div></body></html>',
  ].join('');
}

function textoMetadata(mensaje: Mensaje, clave: string): string {
  const valor = mensaje.metadata?.[clave];
  return typeof valor === 'string' ? valor : '';
}

export function crearProveedorCorreo(config: ConfigCorreo): ProveedorCorreo {
  return {
    async enviar(mensaje) {
      if (!config.apiKey) {
        console.info(`[correo:registro] ${mensaje.destinatario} · ${mensaje.asunto}`);
        return;
      }

      const ics = textoMetadata(mensaje, 'ics');
      const replyTo = textoMetadata(mensaje, 'replyTo') || config.replyTo;
      const cuerpo = JSON.stringify({
        sender: {
          name: NOMBRE_REMITENTE,
          email: `${remitenteDe(mensaje.plantilla)}@${config.dominio}`,
        },
        to: [{ email: mensaje.destinatario }],
        subject: mensaje.asunto,
        textContent: mensaje.cuerpo,
        htmlContent: textoMetadata(mensaje, 'html') || htmlDe(mensaje.cuerpo),
        ...(replyTo ? { replyTo: { email: replyTo } } : {}),
        ...(ics
          ? { attachment: [{ content: Buffer.from(ics, 'utf8').toString('base64'), name: 'invitacion.ics' }] }
          : {}),
      });

      let respuesta: Response;
      try {
        respuesta = await fetch(URL_ENVIO, {
          method: 'POST',
          headers: {
            'api-key': config.apiKey,
            'content-type': 'application/json',
            accept: 'application/json',
          },
          body: cuerpo,
          signal: AbortSignal.timeout(config.timeoutMs),
        });
      } catch (error) {
        // fetch solo entrega "fetch failed": la causa real viene en `cause`.
        const causa = (error as { cause?: { code?: string; errno?: string; message?: string } }).cause;
        const codigo = causa?.code ?? causa?.errno;
        const detalle = causa?.message ?? (error instanceof Error ? error.message : 'Error de red');
        throw errorEnvio(
          `No se pudo conectar con Brevo${codigo ? ` (${codigo})` : ''}: ${detalle}`,
          true,
          error,
        );
      }

      if (!respuesta.ok) {
        const detalle = await respuesta.text().catch(() => '');
        const reintentable = respuesta.status === 408 || respuesta.status === 429 || respuesta.status >= 500;
        throw errorEnvio(
          `Brevo ${respuesta.status}${detalle ? `: ${detalle.slice(0, 200)}` : ''}`,
          reintentable,
        );
      }
    },
  };
}
