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

  it('arma el resultado del proceso con el motivo del cierre', () => {
    const mensaje = construirMensaje('proceso_cerrado', {
      nombre: 'Ana',
      cargo: 'Operadora',
      resultado: 'Rechazado',
      motivo: 'No cumple el perfil',
    });
    expect(mensaje.asunto).toContain('Resultado');
    expect(mensaje.cuerpo).toContain('no continuaremos');
    expect(mensaje.cuerpo).toContain('No cumple el perfil');
  });

  it('felicita cuando el proceso termina en contratación', () => {
    const mensaje = construirMensaje('proceso_cerrado', {
      nombre: 'Ana',
      cargo: 'Operadora',
      resultado: 'Contratado',
    });
    expect(mensaje.asunto).toContain('Felicitaciones');
    expect(mensaje.cuerpo).toContain('contratación');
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

  it('no encola dominios de prueba cuando la protección está activa', async () => {
    const r = repos();
    const servicio = crearServicioNotificaciones({
      repo: r.mensajes,
      proveedor: { enviar: vi.fn(async () => ({})) },
      bloquearDominiosDePrueba: true,
    });

    const creado = await servicio.encolar({
      plantilla: 'postulacion_recibida',
      destinatario: 'ana@postulante.test',
      datos: { nombre: 'Ana', cargo: 'Operadora' },
    });

    expect(creado).toBeNull();
    expect(r.mensajesCola).toHaveLength(0);
  });

  it('no procesa nada si el cupo diario está agotado', async () => {
    const r = repos();
    const enviar = vi.fn(async () => ({}));
    const servicio = crearServicioNotificaciones({ repo: r.mensajes, proveedor: { enviar } });
    await servicio.encolar({
      plantilla: 'postulacion_recibida',
      destinatario: 'ana@correo.test',
      datos: { nombre: 'Ana', cargo: 'Operadora' },
    });
    r.mensajes.reservarCupo = async () => 0;

    expect(await servicio.procesar()).toBe(0);
    expect(enviar).not.toHaveBeenCalled();
    expect(r.mensajesCola[0].estado).toBe('pendiente');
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

    await servicio.reintentar(mensaje.id);

    expect(mensaje.estado).toBe('pendiente');
    expect(mensaje.intentos).toBe(0);
    expect(mensaje.ultimoError).toBeNull();
  });
});
