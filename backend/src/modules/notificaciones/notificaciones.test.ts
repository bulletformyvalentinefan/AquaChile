import { describe, expect, it, vi } from 'vitest';
import { crearServicioNotificaciones } from './notificaciones.service.js';
import { construirMensaje } from './notificaciones.plantillas.js';
import type { Mensaje } from './notificaciones.model.js';
import { reposEnMemoria } from '../../test/fakes.js';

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

  it('deja el mensaje reintentable si el proveedor falla', async () => {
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

    expect(r.mensajesCola[0].estado).toBe('error');
    expect(r.mensajesCola[0].ultimoError).toBe('sin red');
  });
});
