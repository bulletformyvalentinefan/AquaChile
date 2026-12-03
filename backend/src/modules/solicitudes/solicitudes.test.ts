import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { crearApp } from '../../app.js';
import { ADMIN, ANALISTA, CANDIDATO, EVALUADORA, JEFATURA, como, evaluacion, postulacion, reposEnMemoria, solicitud } from '../../test/fakes.js';
import type { EstadoSolicitud } from '../../catalogos.js';

describe('transiciones de solicitudes', () => {
  const casos: [EstadoSolicitud, EstadoSolicitud, number][] = [
    ['Pendiente', 'En proceso', 200],
    ['Pendiente', 'Finalizada', 409],
    ['En proceso', 'Pendiente', 200],
    ['En proceso', 'Finalizada', 409],
    ['Finalizada', 'Pendiente', 409],
  ];
  it.each(casos)('%s → %s devuelve %i', async (desde, hasta, status) => {
    const s = solicitud({ estado: desde, responsableId: EVALUADORA.id });
    const repos = reposEnMemoria([s]);
    const r = await request(crearApp(repos)).patch(`/api/solicitudes/${s.id}/estado`).set(como(ADMIN)).send({ estado: hasta });
    expect(r.status).toBe(status);
    expect(repos.datos[0].estado).toBe(status === 200 ? hasta : desde);
  });

  it('no inicia sin responsable', async () => {
    const s = solicitud();
    const repos = reposEnMemoria([s]);
    const r = await request(crearApp(repos)).patch(`/api/solicitudes/${s.id}/estado`).set(como(ADMIN)).send({ estado: 'En proceso' });
    expect(r.status).toBe(409);
    expect(repos.datos[0].estado).toBe('Pendiente');
  });

  it('al iniciar el proceso no salta a Entrevista Agendada', async () => {
    const s = solicitud({ estado: 'Pendiente', etapaPlanner: 'Evaluación Recibida', responsableId: EVALUADORA.id });
    const repos = reposEnMemoria([s]);
    const r = await request(crearApp(repos)).patch(`/api/solicitudes/${s.id}/estado`).set(como(ADMIN)).send({ estado: 'En proceso' });
    expect(r.status).toBe(200);
    expect(repos.datos[0]).toMatchObject({
      estado: 'En proceso',
      etapaPlanner: 'Evaluación Recibida',
    });
  });

  it('tolera un reintento al mismo estado', async () => {
    const s = solicitud({ estado: 'Pendiente' });
    const repos = reposEnMemoria([s]);
    const r = await request(crearApp(repos)).patch(`/api/solicitudes/${s.id}/estado`).set(como(ADMIN)).send({ estado: 'Pendiente' });
    expect(r.status).toBe(200);
    expect(repos.datos[0].estado).toBe('Pendiente');
  });

  it('no vuelve a Pendiente una solicitud que ya avanzó de etapa', async () => {
    const s = solicitud({ estado: 'En proceso', etapaPlanner: 'Entrevista Realizada', responsableId: EVALUADORA.id });
    const repos = reposEnMemoria([s]);
    const r = await request(crearApp(repos)).patch(`/api/solicitudes/${s.id}/estado`).set(como(EVALUADORA)).send({ estado: 'Pendiente' });
    expect(r.status).toBe(409);
    expect(r.body.error).toContain('avanzó');
    expect(repos.datos[0].estado).toBe('En proceso');
  });

  it('el evaluador puede mover a Entrevista Agendada', async () => {
    const s = solicitud({ estado: 'En proceso', etapaPlanner: 'Evaluación Recibida', responsableId: EVALUADORA.id });
    const repos = reposEnMemoria([s]);
    const r = await request(crearApp(repos))
      .patch(`/api/solicitudes/${s.id}/planner`)
      .set(como(EVALUADORA))
      .send({ etapa: 'Entrevista Agendada', fechaEntrevista: '2026-12-10' });
    expect(r.status).toBe(200);
    expect(repos.datos[0]).toMatchObject({
      estado: 'En proceso',
      etapaPlanner: 'Entrevista Agendada',
      fechaEntrevista: '2026-12-10',
    });
  });

  it('guarda el evento del organizador en Google Calendar', async () => {
    const s = solicitud({ responsableId: EVALUADORA.id });
    const repos = reposEnMemoria([s]);
    const r = await request(crearApp(repos))
      .put(`/api/solicitudes/${s.id}`)
      .set(como(ANALISTA))
      .send({
        organizadorGoogleEventUrl: 'https://calendar.google.com/event?eid=demo',
        organizadorGoogleEventId: 'ac00000000000040008000000000000001',
      });

    expect(r.status).toBe(200);
    expect(r.body).toMatchObject({
      organizadorGoogleEventUrl: 'https://calendar.google.com/event?eid=demo',
      organizadorGoogleEventId: 'ac00000000000040008000000000000001',
    });
  });
});

describe('historial de la solicitud', () => {
  it('lista los eventos con el nombre del actor', async () => {
    const s = solicitud({ responsableId: EVALUADORA.id });
    const repos = reposEnMemoria([s]);
    const app = crearApp(repos);
    await request(app).patch(`/api/solicitudes/${s.id}/estado`).set(como(EVALUADORA)).send({ estado: 'En proceso' });

    const r = await request(app).get(`/api/solicitudes/${s.id}/eventos`).set(como(EVALUADORA));

    expect(r.status).toBe(200);
    expect(r.body).toEqual([
      expect.objectContaining({ accion: 'estado_cambiado', actorNombre: EVALUADORA.nombre, actorRol: 'evaluador' }),
    ]);
  });

  it('oculta el historial de una solicitud no asignada al evaluador', async () => {
    const s = solicitud();
    const repos = reposEnMemoria([s]);
    const r = await request(crearApp(repos)).get(`/api/solicitudes/${s.id}/eventos`).set(como(EVALUADORA));
    expect(r.status).toBe(404);
  });
});

describe('confirmación de entrevista', () => {
  it('el analista registra la respuesta y queda auditada', async () => {
    const s = solicitud({ responsableId: EVALUADORA.id, fechaEntrevista: '2026-11-25', horaEntrevista: '10:00' });
    const repos = reposEnMemoria([s]);
    const app = crearApp(repos);

    const r = await request(app).patch(`/api/solicitudes/${s.id}/confirmacion`).set(como(ANALISTA)).send({ confirmacion: 'confirmada' });

    expect(r.status).toBe(200);
    expect(r.body.confirmacion).toBe('confirmada');
    expect(repos.datos[0].confirmacion).toBe('confirmada');
    const eventos = await request(app).get(`/api/solicitudes/${s.id}/eventos`).set(como(ANALISTA));
    expect(eventos.body).toEqual([
      expect.objectContaining({ accion: 'confirmacion_actualizada', actorNombre: ANALISTA.nombre, datos: { confirmacion: 'confirmada' } }),
    ]);
  });

  it('el evaluador registra la respuesta de su entrevista', async () => {
    const s = solicitud({ responsableId: EVALUADORA.id, fechaEntrevista: '2026-11-25', horaEntrevista: '10:00' });
    const repos = reposEnMemoria([s]);
    const r = await request(crearApp(repos)).patch(`/api/solicitudes/${s.id}/confirmacion`).set(como(EVALUADORA)).send({ confirmacion: 'confirmada' });
    expect(r.status).toBe(200);
    expect(repos.datos[0].confirmacion).toBe('confirmada');
  });

  it('rechaza una respuesta inválida', async () => {
    const s = solicitud({ responsableId: EVALUADORA.id, fechaEntrevista: '2026-11-25', horaEntrevista: '10:00' });
    const repos = reposEnMemoria([s]);
    const r = await request(crearApp(repos)).patch(`/api/solicitudes/${s.id}/confirmacion`).set(como(ANALISTA)).send({ confirmacion: 'quizás' });
    expect(r.status).toBe(400);
    expect(repos.datos[0].confirmacion).toBe('pendiente');
  });

  it('exige una entrevista agendada y una solicitud vigente', async () => {
    const sinFecha = reposEnMemoria([solicitud({ responsableId: EVALUADORA.id })]);
    const r1 = await request(crearApp(sinFecha)).patch(`/api/solicitudes/${sinFecha.datos[0].id}/confirmacion`).set(como(ANALISTA)).send({ confirmacion: 'confirmada' });
    expect(r1.status).toBe(409);

    const finalizada = reposEnMemoria([solicitud({ estado: 'Finalizada', fechaEntrevista: '2026-11-25', horaEntrevista: '10:00' })]);
    const r2 = await request(crearApp(finalizada)).patch(`/api/solicitudes/${finalizada.datos[0].id}/confirmacion`).set(como(ANALISTA)).send({ confirmacion: 'confirmada' });
    expect(r2.status).toBe(409);
  });
});

describe('filtros de agenda y evaluación', () => {
  it('filtra entrevistas de hoy y evaluación pendiente', async () => {
    const hoy = new Date().toISOString().slice(0, 10);
    const repos = reposEnMemoria([
      solicitud({ id: '20000000-0000-4000-8000-000000000001', estado: 'En proceso', fechaEntrevista: hoy, confirmacion: 'pendiente' }),
      solicitud({ id: '20000000-0000-4000-8000-000000000002', estado: 'En proceso' }),
    ]);
    repos.evaluacionesDatos.push(evaluacion({ solicitudId: repos.datos[1].id, estado: 'Completada' }));
    const app = crearApp(repos);

    const agenda = await request(app).get('/api/solicitudes?entrevista=hoy&confirmacion=pendiente').set(como(ADMIN));
    expect(agenda.status).toBe(200);
    expect(agenda.body.map((s: { id: string }) => s.id)).toEqual([repos.datos[0].id]);

    const pendientes = await request(app).get('/api/solicitudes?evaluacionPendiente=true').set(como(ADMIN));
    expect(pendientes.body.map((s: { id: string }) => s.id)).toEqual([repos.datos[0].id]);
  });
});

describe('alcance de jefatura', () => {
  it('lista y abre todas las solicitudes en lectura', async () => {
    const propia = solicitud({ id: '20000000-0000-4000-8000-000000000001' });
    const ajena = solicitud({ id: '20000000-0000-4000-8000-000000000002', cargo: 'Analista de calidad' });
    const repos = reposEnMemoria([propia, ajena]);
    const app = crearApp(repos);
    const req = await request(app).post('/api/requisiciones').set(como(JEFATURA)).send({
      titulo: 'Operador de planta', cargo: 'Operador de planta', familia: 'Operativo',
    });
    expect(req.status).toBe(201);
    repos.postulacionesDatos.push(postulacion({ solicitudId: propia.id, requisicionId: req.body.id }));

    const lista = await request(app).get('/api/solicitudes').set(como(JEFATURA));
    expect(lista.status).toBe(200);
    expect(lista.body.map((s: { id: string }) => s.id)).toEqual(expect.arrayContaining([propia.id, ajena.id]));

    expect((await request(app).get(`/api/solicitudes/${propia.id}`).set(como(JEFATURA))).status).toBe(200);
    expect((await request(app).get(`/api/solicitudes/${ajena.id}`).set(como(JEFATURA))).status).toBe(200);
    expect((await request(app).get(`/api/solicitudes/${ajena.id}/eventos`).set(como(JEFATURA))).status).toBe(200);
  });
});

describe('responsable de solicitudes activas', () => {
  it('rechaza un responsable no habilitado', async () => {
    const s = solicitud();
    const repos = reposEnMemoria([s]);
    const r = await request(crearApp(repos)).put(`/api/solicitudes/${s.id}`).set(como()).send({ responsableId: ANALISTA.id });
    expect(r.status).toBe(400);
    expect(repos.datos[0].responsableId).toBeNull();
  });

  it('rechaza editar una finalizada', async () => {
    const s = solicitud({ estado: 'Finalizada' });
    const repos = reposEnMemoria([s]);
    const r = await request(crearApp(repos)).put(`/api/solicitudes/${s.id}`).set(como()).send({ observaciones: 'Cambio' });
    expect(r.status).toBe(409);
    expect(repos.datos[0]).toEqual(s);
  });

  it('rechaza quitar al responsable después de iniciar', async () => {
    const s = solicitud({ responsableId: EVALUADORA.id });
    const repos = reposEnMemoria([s]);
    const app = crearApp(repos);
    expect((await request(app).patch(`/api/solicitudes/${s.id}/estado`).set(como(ADMIN)).send({ estado: 'En proceso' })).status).toBe(200);
    const r = await request(app).put(`/api/solicitudes/${s.id}`).set(como()).send({ responsableId: null });
    expect(r.status).toBe(409);
    expect(repos.datos[0]).toMatchObject({ estado: 'En proceso', responsableId: EVALUADORA.id });
  });
});

describe('correos del flujo de entrevista', () => {
  it('reagenda con invitación .ics y SEQUENCE incrementado', async () => {
    const s = solicitud({ responsableId: EVALUADORA.id, fechaEntrevista: '2026-11-25', horaEntrevista: '10:00' });
    const repos = reposEnMemoria([s]);

    const r = await request(crearApp(repos))
      .patch(`/api/solicitudes/${s.id}/entrevista`)
      .set(como(ANALISTA))
      .send({ fecha: '2026-12-01', hora: '14:00', calendario: 'local' });

    expect(r.status).toBe(200);
    const mensaje = repos.mensajesCola.find((m) => m.destinatario === 'pedro@correo.test');
    expect(mensaje).toMatchObject({ plantilla: 'entrevista_reagendada' });
    expect(String(mensaje?.metadata.ics)).toContain('DTSTART:20261201T170000Z');
    expect(String(mensaje?.metadata.ics)).toContain('SEQUENCE:1');
    expect(repos.mensajesCola.find((m) => m.destinatario === EVALUADORA.correo)).toMatchObject({ plantilla: 'entrevista_reagendada' });
  });

  it('cancela con METHOD:CANCEL y limpia la fecha', async () => {
    const s = solicitud({ responsableId: EVALUADORA.id, fechaEntrevista: '2026-11-25', horaEntrevista: '10:00' });
    const repos = reposEnMemoria([s]);

    const r = await request(crearApp(repos))
      .delete(`/api/solicitudes/${s.id}/entrevista`)
      .set(como(ANALISTA));

    expect(r.status).toBe(200);
    expect(repos.datos[0].fechaEntrevista).toBeNull();
    const mensaje = repos.mensajesCola.find((m) => m.destinatario === 'pedro@correo.test');
    expect(mensaje).toMatchObject({ plantilla: 'entrevista_cancelada' });
    expect(String(mensaje?.metadata.ics)).toContain('METHOD:CANCEL');
  });

  it('no reabre una solicitud finalizada al reagendar', async () => {
    const s = solicitud({ estado: 'Finalizada', responsableId: EVALUADORA.id, fechaEntrevista: '2026-11-25', horaEntrevista: '10:00' });
    const repos = reposEnMemoria([s]);

    const r = await request(crearApp(repos))
      .patch(`/api/solicitudes/${s.id}/entrevista`)
      .set(como(ANALISTA))
      .send({ fecha: '2026-12-01', hora: '14:00', calendario: 'local' });

    expect(r.status).toBe(409);
    expect(repos.datos[0].estado).toBe('Finalizada');
    expect(repos.mensajesCola).toHaveLength(0);
  });

  it('pide antecedentes al correo del candidato', async () => {
    const s = solicitud({ responsableId: EVALUADORA.id });
    const repos = reposEnMemoria([s]);

    const r = await request(crearApp(repos))
      .post(`/api/solicitudes/${s.id}/solicitar-datos`)
      .set(como(ANALISTA))
      .send({ detalle: 'Necesitamos tu certificado de antecedentes.', documentos: ['Certificado de antecedentes'] });

    expect(r.status).toBe(202);
    const mensaje = repos.mensajesCola.find((m) => m.destinatario === 'pedro@correo.test');
    expect(mensaje).toMatchObject({ plantilla: 'informacion_adicional' });
    expect(mensaje?.cuerpo).toContain('Certificado de antecedentes');
  });

  it('envía un mensaje libre al postulante', async () => {
    const s = solicitud({ responsableId: EVALUADORA.id });
    const repos = reposEnMemoria([s]);

    const r = await request(crearApp(repos))
      .post(`/api/solicitudes/${s.id}/contactar`)
      .set(como(ANALISTA))
      .send({ asunto: 'Disponibilidad para entrevista', mensaje: '¿Puedes asistir el viernes a las 10:00?' });

    expect(r.status).toBe(202);
    const mensaje = repos.mensajesCola.find((m) => m.destinatario === 'pedro@correo.test');
    expect(mensaje).toMatchObject({
      plantilla: 'mensaje_candidato',
      asunto: 'Disponibilidad para entrevista',
    });
    expect(mensaje?.cuerpo).toContain('¿Puedes asistir el viernes a las 10:00?');
  });

  it('rechaza pedir antecedentes sin detalle', async () => {    const s = solicitud({ responsableId: EVALUADORA.id });
    const repos = reposEnMemoria([s]);

    const r = await request(crearApp(repos))
      .post(`/api/solicitudes/${s.id}/solicitar-datos`)
      .set(como(ANALISTA))
      .send({ detalle: 'corto' });

    expect(r.status).toBe(400);
    expect(repos.mensajesCola).toHaveLength(0);
  });

  it('rechaza una hora de entrevista fuera de rango', async () => {
    const s = solicitud({ responsableId: EVALUADORA.id });
    const repos = reposEnMemoria([s]);

    const r = await request(crearApp(repos))
      .patch(`/api/solicitudes/${s.id}/entrevista`)
      .set(como(ANALISTA))
      .send({ fecha: '2026-12-01', hora: '25:99', calendario: 'local' });

    expect(r.status).toBe(400);
    expect(r.body.campos.hora).toBeDefined();
  });
});

describe('asignación masiva de responsables', () => {
  const OTRA = {
    id: '00000000-0000-4000-8000-000000000004',
    nombre: 'Otro Evaluador',
    correo: 'evaluador2@demo.cl',
    rol: 'evaluador' as const,
  };
  const segunda = solicitud({ id: '20000000-0000-4000-8000-000000000099' });

  it('asigna a un evaluador y audita al actor', async () => {
    const repos = reposEnMemoria([solicitud(), segunda]);
    const r = await request(crearApp(repos))
      .patch('/api/solicitudes/asignar')
      .set(como(ANALISTA))
      .send({ ids: repos.datos.map((s) => s.id), responsableId: EVALUADORA.id });

    expect(r.status).toBe(200);
    expect(r.body.asignadas).toHaveLength(2);
    expect(repos.datos.every((s) => s.responsableId === EVALUADORA.id)).toBe(true);
    expect(repos.eventos.at(-1)).toMatchObject({
      accion: 'responsable_asignado',
      actorId: ANALISTA.id,
      actorRol: 'analista',
    });
    expect(repos.avisosDatos.filter((a) => a.usuarioId === EVALUADORA.id)).toHaveLength(2);
  });

  it('rota al evaluador con menos solicitudes activas', async () => {
    const repos = reposEnMemoria([
      solicitud({ id: '20000000-0000-4000-8000-000000000010', responsableId: EVALUADORA.id }),
      solicitud({ id: '20000000-0000-4000-8000-000000000011' }),
      solicitud({ id: '20000000-0000-4000-8000-000000000012' }),
    ]);
    repos.usuariosDatos.push(OTRA);

    const r = await request(crearApp(repos))
      .patch('/api/solicitudes/asignar')
      .set(como(ANALISTA))
      .send({ ids: ['20000000-0000-4000-8000-000000000011', '20000000-0000-4000-8000-000000000012'], rotacion: true });

    expect(r.status).toBe(200);
    // La primera va a quien está libre; la segunda equilibra al otro.
    expect(repos.datos[1].responsableId).toBe(OTRA.id);
    expect(new Set([repos.datos[1].responsableId, repos.datos[2].responsableId])).toEqual(
      new Set([EVALUADORA.id, OTRA.id]),
    );
  });

  it('reporta las finalizadas sin frenar al resto', async () => {
    const repos = reposEnMemoria([
      solicitud(),
      segunda,
      solicitud({ id: '20000000-0000-4000-8000-000000000013', estado: 'Finalizada' }),
    ]);

    const r = await request(crearApp(repos))
      .patch('/api/solicitudes/asignar')
      .set(como(ANALISTA))
      .send({ ids: repos.datos.map((s) => s.id), responsableId: EVALUADORA.id });

    expect(r.status).toBe(200);
    expect(r.body.asignadas).toHaveLength(2);
    expect(r.body.errores).toEqual([{ id: '20000000-0000-4000-8000-000000000013', error: 'La solicitud está finalizada' }]);
    expect(repos.datos[2].responsableId).toBeNull();
  });

  it('solo la abre admin o analista', async () => {
    for (const usuario of [JEFATURA, EVALUADORA]) {
      const repos = reposEnMemoria([solicitud()]);
      const r = await request(crearApp(repos))
        .patch('/api/solicitudes/asignar')
        .set(como(usuario))
        .send({ ids: [repos.datos[0].id], responsableId: EVALUADORA.id });
      expect(r.status).toBe(403);
    }
  });

  it('devuelve la carga activa por evaluador', async () => {
    const repos = reposEnMemoria([
      solicitud({ responsableId: EVALUADORA.id }),
      solicitud({ id: segunda.id, estado: 'Finalizada', responsableId: EVALUADORA.id }),
    ]);

    const r = await request(crearApp(repos)).get('/api/solicitudes/carga').set(como(ANALISTA));

    expect(r.status).toBe(200);
    expect(r.body).toContainEqual({
      id: EVALUADORA.id,
      nombre: EVALUADORA.nombre,
      correo: EVALUADORA.correo,
      activas: 1,
    });
  });
});

describe('cierre con resultado', () => {
  it('exige evaluación completada para contratar o rechazar', async () => {
    const s = solicitud({ estado: 'En proceso', responsableId: EVALUADORA.id });
    const repos = reposEnMemoria([s]);
    const r = await request(crearApp(repos))
      .patch(`/api/solicitudes/${s.id}/cierre`)
      .set(como(ANALISTA))
      .send({ resultado: 'Contratado', motivo: 'Cumple el perfil' });
    expect(r.status).toBe(409);
    expect(repos.datos[0].resultadoProceso).toBeNull();
  });

  it('cierra con resultado, motivo y evento de auditoría', async () => {
    const s = solicitud({ estado: 'En proceso', responsableId: EVALUADORA.id });
    const repos = reposEnMemoria([s]);
    repos.evaluacionesDatos.push(evaluacion({ solicitudId: s.id, estado: 'Completada' }));
    const app = crearApp(repos);

    const r = await request(app)
      .patch(`/api/solicitudes/${s.id}/cierre`)
      .set(como(ANALISTA))
      .send({ resultado: 'Contratado', motivo: 'Cumple el perfil y aprobó las pruebas' });

    expect(r.status).toBe(200);
    expect(r.body).toMatchObject({
      estado: 'Finalizada',
      etapaPlanner: 'Informe enviado',
      resultadoProceso: 'Contratado',
      motivoCierre: 'Cumple el perfil y aprobó las pruebas',
    });
    expect(repos.datos[0].cerradaPor).toBe(ANALISTA.id);
    const eventos = await request(app).get(`/api/solicitudes/${s.id}/eventos`).set(como(ANALISTA));
    expect(eventos.body).toEqual([
      expect.objectContaining({ accion: 'solicitud_cerrada', datos: expect.objectContaining({ resultado: 'Contratado' }) }),
    ]);
  });

  it('no permite sobrescribir un resultado y bloquea al evaluador', async () => {
    const s = solicitud({ estado: 'Finalizada', resultadoProceso: 'Rechazado', motivoCierre: 'Sin experiencia' });
    const repos = reposEnMemoria([s]);
    const app = crearApp(repos);
    expect((await request(app).patch(`/api/solicitudes/${s.id}/cierre`).set(como(ANALISTA)).send({ resultado: 'Contratado', motivo: 'Cambio' })).status).toBe(409);
    expect((await request(app).patch(`/api/solicitudes/${s.id}/cierre`).set(como(EVALUADORA)).send({ resultado: 'Contratado', motivo: 'Cambio' })).status).toBe(403);
  });

  it('cierra varias solicitudes y reporta errores por separado', async () => {
    const a = solicitud({ id: '20000000-0000-4000-8000-000000000001', estado: 'Pendiente' });
    const b = solicitud({ id: '20000000-0000-4000-8000-000000000002', estado: 'En proceso' });
    const repos = reposEnMemoria([a, b]);
    repos.evaluacionesDatos.push(evaluacion({ solicitudId: b.id, estado: 'Completada' }));
    const r = await request(crearApp(repos))
      .patch('/api/solicitudes/cierre')
      .set(como(ANALISTA))
      .send({ ids: [a.id, b.id], resultado: 'Cerrado', motivo: 'Cierre administrativo' });
    expect(r.status).toBe(200);
    expect(r.body.cerradas).toEqual([a.id, b.id]);
    expect(r.body.errores).toEqual([]);
  });

  it('cierra como Desistió, rechaza la postulación y avisa al candidato', async () => {
    const s = solicitud({ estado: 'En proceso', responsableId: EVALUADORA.id });
    const repos = reposEnMemoria([s]);
    repos.postulacionesDatos.push(postulacion({
      solicitudId: s.id,
      estado: 'Aceptada',
      motivoRechazo: null,
    }));

    const r = await request(crearApp(repos))
      .patch(`/api/solicitudes/${s.id}/cierre`)
      .set(como(ANALISTA))
      .send({ resultado: 'Desistió', motivo: 'El candidato no pudo continuar' });

    expect(r.status).toBe(200);
    expect(repos.postulacionesDatos[0]).toMatchObject({
      estado: 'Rechazada',
      motivoRechazo: 'El candidato no pudo continuar',
    });
    expect(repos.mensajesCola).toContainEqual(expect.objectContaining({
      plantilla: 'proceso_cerrado',
      destinatario: CANDIDATO.correo,
      solicitudId: s.id,
    }));
  });
});
