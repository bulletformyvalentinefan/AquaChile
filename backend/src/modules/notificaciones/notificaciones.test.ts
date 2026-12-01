import { describe, expect, it, vi } from 'vitest';
import { crearServicioNotificaciones } from './notificaciones.service.js';
import { construirMensaje } from './notificaciones.plantillas.js';
import type { Mensaje } from './notificaciones.model.js';
import { JEFATURA, reposEnMemoria } from '../../test/fakes.js';

function repos() {
  return reposEnMemoria();
}

describe('notificaciones', () => {
  it('arma una plantilla con los datos de la entrevista', () => {
    const mensaje = construirMensaje('entrevista_agendada', {
      nombre: 'Ana',
      cargo: 'Operadora',
      fecha: '2026-11-25',
      hora: '14:30',
      enlace: 'https://teams.example/join',
    });
    expect(mensaje.asunto).toContain('Operadora');
    expect(mensaje.cuerpo).toContain('2026-11-25 a las 14:30');
    expect(mensaje.cuerpo).toContain('https://teams.example/join');
  });

  it('encola y marca enviado cuando el proveedor responde', async () => {
    const r = repos();
    const enviar = vi.fn(async (_mensaje: Mensaje) => ({}));
    const servicio = crearServicioNotificaciones({ repo: r.mensajes, proveedor: { enviar } });

    await servicio.encolar({
      plantilla: 'postulacion_recibida',
      destinatario: 'ANA@CORREO.TEST',
      datos: { nombre: 'Ana', cargo: 'Operadora' },
    });

    expect(r.mensajesCola[0].destinatario).toBe('ana@correo.test');
    expect(await servicio.procesar()).toBe(1);
    expect(enviar).toHaveBeenCalledOnce();
    expect(r.mensajesCola[0].estado).toBe('enviado');
  });

  it('mantiene pendiente un fallo transitorio y lo reintenta', async () => {
    const r = repos();
    const servicio = crearServicioNotificaciones({
      repo: r.mensajes,
      proveedor: { enviar: vi.fn(async () => { throw new Error('sin red'); }) },
    });

    await servicio.encolar({
      plantilla: 'postulacion_aceptada',
      destinatario: 'ana@correo.test',
      datos: { nombre: 'Ana', cargo: 'Operadora' },
    });
    await servicio.procesar();

    expect(r.mensajesCola[0].estado).toBe('pendiente');
    expect(r.mensajesCola[0].intentos).toBe(1);
    expect(r.mensajesCola[0].ultimoError).toBe('sin red');
  });

  it('marca error de inmediato cuando el proveedor rechaza el envío', async () => {
    const r = repos();
    const error = Object.assign(new Error('Brevo 401: no autorizado'), { reintentable: false });
    const servicio = crearServicioNotificaciones({
      repo: r.mensajes,
      proveedor: { enviar: vi.fn(async () => { throw error; }) },
    });

    await servicio.encolar({
      plantilla: 'postulacion_aceptada',
      destinatario: 'ana@correo.test',
      datos: { nombre: 'Ana', cargo: 'Operadora' },
    });
    await servicio.procesar();

    expect(r.mensajesCola[0].estado).toBe('error');
    expect(r.mensajesCola[0].ultimoError).toBe('Brevo 401: no autorizado');
  });

  it('reinicia los intentos al reenviar manualmente', async () => {
    const r = repos();
    const servicio = crearServicioNotificaciones({
      repo: r.mensajes,
      proveedor: { enviar: vi.fn(async () => {}) },
    });
    await servicio.encolar({
      plantilla: 'postulacion_aceptada',
      destinatario: 'ana@correo.test',
      datos: { nombre: 'Ana', cargo: 'Operadora' },
    });
    const mensaje = r.mensajesCola[0];
    mensaje.estado = 'error';
    mensaje.intentos = 5;
    mensaje.ultimoError = 'sin red';

    expect(await servicio.reintentar(mensaje.id)).toBe(true);

    expect(mensaje.estado).toBe('pendiente');
    expect(mensaje.intentos).toBe(0);
    expect(mensaje.ultimoError).toBeNull();
  });

  it('no reenvía un mensaje que no está en error', async () => {
    const r = repos();
    const servicio = crearServicioNotificaciones({
      repo: r.mensajes,
      proveedor: { enviar: vi.fn(async () => {}) },
    });
    await servicio.encolar({
      plantilla: 'postulacion_aceptada',
      destinatario: 'ana@correo.test',
      datos: { nombre: 'Ana', cargo: 'Operadora' },
    });
    const mensaje = r.mensajesCola[0];
    expect(await servicio.reintentar(mensaje.id)).toBe(false);
    expect(mensaje.estado).toBe('pendiente');
  });

  it('acota los correos de jefatura a sus solicitudes', async () => {
    const r = repos();
    const servicio = crearServicioNotificaciones({
      repo: r.mensajes,
      proveedor: { enviar: vi.fn(async () => {}) },
      solicitudes: {
        obtener: async () => ({ id: 's1', cargo: 'Técnico' }),
        esDeJefatura: async () => false,
      } as never,
    });

    expect(await servicio.listar({}, JEFATURA)).toEqual([]);
    await expect(servicio.listar({ solicitudId: 's1' }, JEFATURA)).rejects.toThrow('Solicitud');
  });
});
