import { z } from 'zod';
import { describe, expect, it } from 'vitest';
import { crearServicioAuditoria } from '../auditoria/auditoria.service.js';
import { ANALISTA, crearRepoAccionesFake, reposEnMemoria } from '../../test/fakes.js';
import type { ClienteAsistente } from './asistente.cliente.js';
import type { DefinicionHerramienta } from './asistente.herramientas.js';
import { crearServicioAsistente } from './asistente.service.js';

function montar() {
  const repos = reposEnMemoria();
  const acciones = crearRepoAccionesFake();
  let ejecuciones = 0;
  let liberar!: () => void;
  const bloqueo = new Promise<void>((resolver) => {
    liberar = resolver;
  });
  const herramienta: DefinicionHerramienta = {
    nombre: 'lenta',
    descripcion: 'Herramienta de prueba que espera confirmación.',
    argumentos: '{}',
    esquema: z.object({}).strict(),
    roles: ['admin', 'analista'],
    requiereConfirmacion: true,
    resumir: () => 'Ejecutar la herramienta lenta',
    ejecutar: async () => {
      ejecuciones += 1;
      await bloqueo;
      return { ok: true };
    },
  };
  const cliente: ClienteAsistente = {
    chat: async () => ({
      respuesta: JSON.stringify({ tipo: 'herramienta', nombre: 'lenta', argumentos: {} }),
      modelo: 'test:agente',
    }),
  };
  const servicio = crearServicioAsistente({
    solicitudes: repos.solicitudes,
    candidatos: repos.candidatos,
    documentos: repos.documentos,
    conversaciones: repos.conversaciones,
    cliente,
    acciones,
    herramientas: [herramienta],
    auditoria: crearServicioAuditoria(repos.auditoria),
  });
  return {
    servicio,
    acciones,
    repos,
    ejecuciones: () => ejecuciones,
    liberar,
  };
}

async function proponer(servicio: ReturnType<typeof crearServicioAsistente>) {
  const { conversacion } = await servicio.crearConversacion(ANALISTA.id, { nueva: true });
  await servicio.enviarEnConversacion(ANALISTA, conversacion.id, 'Hazlo');
  return { conversacionId: conversacion.id };
}

describe('confirmación única de propuestas', () => {
  it('solo ejecuta una vez aunque lleguen dos confirmaciones a la vez', async () => {
    const { servicio, acciones, repos, ejecuciones, liberar } = montar();
    const { conversacionId } = await proponer(servicio);
    const accionId = acciones.datos[0].id;

    const primera = servicio.confirmarAccion(ANALISTA, conversacionId, accionId);
    const segunda = servicio.confirmarAccion(ANALISTA, conversacionId, accionId);

    await expect(segunda).rejects.toMatchObject({ status: 409 });
    liberar();
    await expect(primera).resolves.toMatchObject({ resultado: { ok: true } });
    expect(ejecuciones()).toBe(1);
    expect(acciones.datos[0].estado).toBe('ejecutada');
    expect(
      repos.eventos.filter((e) => e.entidad === 'asistente_accion' && e.accion === 'ejecutada'),
    ).toHaveLength(1);
  });

  it('no permite cancelar una propuesta que ya se está ejecutando', async () => {
    const { servicio, acciones, liberar } = montar();
    const { conversacionId } = await proponer(servicio);
    const accionId = acciones.datos[0].id;

    const confirmacion = servicio.confirmarAccion(ANALISTA, conversacionId, accionId);
    await expect(servicio.cancelarAccion(ANALISTA, conversacionId, accionId)).rejects.toMatchObject({
      status: 409,
    });
    liberar();
    await expect(confirmacion).resolves.toMatchObject({ resultado: { ok: true } });
    expect(acciones.datos[0].estado).toBe('ejecutada');
  });
});
