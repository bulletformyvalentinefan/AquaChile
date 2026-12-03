import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { crearApp } from '../../app.js';
import { ADMIN, ANALISTA, EVALUADORA, JEFATURA, clienteM365Falso, como, postulacion, reposEnMemoria } from '../../test/fakes.js';

const pdf = Buffer.from('%PDF-1.4\n1 0 obj<</Type/Catalog>>endobj\ntrailer<</Root 1 0 R>>\n%%EOF');
const cv = { nombre: 'cv.pdf', base64: pdf.toString('base64') };
const nueva = { nombre: 'Camila Rojas', correo: 'camila@correo.test', telefono: '+56 9 7777 7777', cargo: 'Operador/a de planta', familia: 'Operativo', mensaje: 'Quiero postular', cv, consentimiento: true };

async function appConM365(repos: ReturnType<typeof reposEnMemoria>, registro: string[] = []) {
  await repos.m365.guardar({ nombre: 'Demo', tenantDominio: 'demo.onmicrosoft.com', siteId: 's', driveId: 'd' });
  return crearApp(repos, { clienteM365: clienteM365Falso(registro) });
}

describe('postulaciones', () => {
  it('permite editar una solicitud aceptada con mensaje y CV', async () => {
    const repos = reposEnMemoria();
    const p = postulacion({ mensaje: 'x'.repeat(1000), cvUrl: 'https://example.com/' + 'a'.repeat(481) });
    repos.postulacionesDatos.push(p);
    const app = crearApp(repos);
    expect((await request(app).patch(`/api/postulaciones/${p.id}/aceptar`).set(como(ANALISTA)).send({ responsableId: EVALUADORA.id })).status).toBe(200);
    const s = repos.datos[0];
    expect(s.observaciones).toBe(`Postulación recibida desde el portal público.\nCV: ${p.cvUrl}\nMensaje: ${p.mensaje}`);
    expect(repos.documentosDatos[0]).toMatchObject({ solicitudId: s.id, tipo: 'cv', url: p.cvUrl });
    expect(repos.outboxDatos.map((o) => o.operation)).toEqual(['crear_carpeta_sharepoint', 'crear_tarea_planner', 'generar_informe']);
    expect((await request(app).put(`/api/solicitudes/${s.id}`).set(como(ANALISTA)).send({ observaciones: s.observaciones })).status).toBe(200);
  });

  it('filtra CV por palabra clave sin exponer el texto completo', async () => {
    const repos = reposEnMemoria();
    repos.postulacionesDatos.push(postulacion({
      cvTexto: 'Operé maquinaria de proceso durante cuatro años con turnos rotativos.',
    }));

    const r = await request(crearApp(repos))
      .get('/api/postulaciones?keywords=maquinaria&soloCoincidencias=true')
      .set(como(ANALISTA));

    expect(r.status).toBe(200);
    expect(r.body[0].coincidencias).toEqual(['maquinaria']);
    expect(r.body[0].extracto).toContain('maquinaria');
    expect(r.body[0].cvTexto).toBeUndefined();
  });

  it('devuelve la solicitud creada al aceptar para abrirla desde la postulación', async () => {
    const repos = reposEnMemoria();
    repos.postulacionesDatos.push(postulacion());
    const r = await request(crearApp(repos))
      .patch(`/api/postulaciones/${repos.postulacionesDatos[0].id}/aceptar`)
      .set(como(ANALISTA))
      .send({ responsableId: EVALUADORA.id });
    expect(r.status).toBe(200);
    expect(r.body.solicitudId).toBe(repos.datos[0].id);
  });

  it('crea una postulación pública con CV y devuelve un código', async () => {
    const repos = reposEnMemoria();
    const registro: string[] = [];
    const r = await request(await appConM365(repos, registro)).post('/api/public/postulaciones').send(nueva);
    expect(r.status).toBe(201);
    expect(r.body.codigo).toHaveLength(8);
    expect(repos.postulacionesDatos[0]).toMatchObject({ nombre: nueva.nombre, estado: 'Pendiente' });
    expect(repos.postulacionesDatos[0].cvNombre).toMatch(/^cv - [a-z0-9]{8}\.pdf$/);
    const carpeta = registro.find((l) => l.startsWith('asegurarRuta:Postulaciones pendientes/'));
    expect(carpeta).toMatch(new RegExp(`Postulaciones pendientes/\\d{4}-\\d{2}/${nueva.nombre} - [a-z0-9]{8}$`));
    expect(registro.some((l) => l.startsWith('subirArchivo:'))).toBe(true);
    expect(repos.mensajesCola[0]).toMatchObject({ plantilla: 'postulacion_recibida', destinatario: nueva.correo });
  });

  it('registra el CV y encola su movimiento al aceptar', async () => {
    const repos = reposEnMemoria();
    const registro: string[] = [];
    const app = await appConM365(repos, registro);
    const r = await request(app).post('/api/public/postulaciones').send(nueva);
    expect(r.status).toBe(201);

    const p = repos.postulacionesDatos[0];
    expect((await request(app).patch(`/api/postulaciones/${p.id}/aceptar`).set(como(ANALISTA)).send({ responsableId: EVALUADORA.id })).status).toBe(200);
    expect(repos.documentosDatos[0]).toMatchObject({ tipo: 'cv', proveedor: 'sharepoint', nombreOriginal: p.cvNombre });
    expect(repos.outboxDatos.map((o) => o.operation)).toContain('mover_cv');
    expect(registro.some((l) => l.startsWith('moverArchivo:'))).toBe(false);
  });

  it('acepta un CV más grande que el límite JSON general', async () => {
    const repos = reposEnMemoria();
    const grande = Buffer.concat([Buffer.from('%PDF-1.4\n'), Buffer.alloc(200_000, 'x'), Buffer.from('\n%%EOF')]);
    const r = await request(await appConM365(repos)).post('/api/public/postulaciones')
      .send({ ...nueva, cv: { nombre: 'cv.pdf', base64: grande.toString('base64') } });
    expect(r.status).toBe(201);
  });

  it('acepta un CV en Word y conserva la extensión al aceptar', async () => {
    const repos = reposEnMemoria();
    const app = await appConM365(repos);
    const docx = Buffer.from([0x50, 0x4b, 0x03, 0x04, 0x14, 0x00]);
    const r = await request(app).post('/api/public/postulaciones')
      .send({ ...nueva, cv: { nombre: 'cv.docx', base64: docx.toString('base64') } });
    expect(r.status).toBe(201);

    const p = repos.postulacionesDatos[0];
    expect(p.cvNombre).toMatch(/^cv - [a-z0-9]{8}\.docx$/);
    expect((await request(app).patch(`/api/postulaciones/${p.id}/aceptar`).set(como(ANALISTA)).send({ responsableId: EVALUADORA.id })).status).toBe(200);
    expect(repos.documentosDatos[0]).toMatchObject({
      nombreOriginal: p.cvNombre,
      mime: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    });
  });

  it('rechaza un CV con contenido que no coincide con el formato', async () => {
    const r = await request(crearApp(reposEnMemoria())).post('/api/public/postulaciones')
      .send({ ...nueva, cv: { nombre: 'cv.pdf', base64: Buffer.from('no soy un pdf').toString('base64') } });
    expect(r.status).toBe(400);
  });

  it('rechaza datos inválidos o sin consentimiento', async () => {
    const r = await request(crearApp(reposEnMemoria())).post('/api/public/postulaciones').send({ ...nueva, correo: 'mal', consentimiento: false });
    expect(r.status).toBe(400);
    expect(r.body.campos.correo).toBeDefined();
    expect(r.body.campos.consentimiento).toBeDefined();
  });

  it('solo el admin elimina una postulación y bloquea las ya aceptadas', async () => {
    const repos = reposEnMemoria();
    const p = postulacion();
    repos.postulacionesDatos.push(p);
    const app = crearApp(repos);

    expect((await request(app).delete(`/api/postulaciones/${p.id}`).set(como(ANALISTA))).status).toBe(403);
    expect((await request(app).delete(`/api/postulaciones/${p.id}`).set(como(ADMIN))).status).toBe(204);
    expect(repos.postulacionesDatos).toHaveLength(0);

    repos.postulacionesDatos.push(postulacion({ id: '40000000-0000-4000-8000-000000000099', solicitudId: 's1' }));
    expect((await request(app).delete('/api/postulaciones/40000000-0000-4000-8000-000000000099').set(como(ADMIN))).status).toBe(409);
    expect(repos.postulacionesDatos).toHaveLength(1);
  });

  it('permite el mismo correo en otro cargo y bloquea el cargo repetido', async () => {
    const repos = reposEnMemoria();
    const app = await appConM365(repos);

    expect((await request(app).post('/api/public/postulaciones').send(nueva)).status).toBe(201);
    expect((await request(app).post('/api/public/postulaciones').send(nueva)).status).toBe(409);
    const otroCargo = await request(app).post('/api/public/postulaciones')
      .send({ ...nueva, cargo: 'Operador de máquina' });
    expect(otroCargo.status).toBe(201);
  });

  it('ignora el honeypot sin guardar ni subir el CV', async () => {
    const repos = reposEnMemoria();
    const registro: string[] = [];
    expect((await request(await appConM365(repos, registro)).post('/api/public/postulaciones').send({ ...nueva, website: 'spam' })).status).toBe(201);
    expect(repos.postulacionesDatos).toHaveLength(0);
    expect(registro).toHaveLength(0);
  });

  it('exige elegir evaluador al aceptar', async () => {
    const repos = reposEnMemoria();
    repos.postulacionesDatos.push(postulacion());
    const r = await request(crearApp(repos))
      .patch(`/api/postulaciones/${repos.postulacionesDatos[0].id}/aceptar`)
      .set(como(ANALISTA))
      .send({});
    expect(r.status).toBe(400);
    expect(r.body.campos.responsableId).toBeDefined();
  });

  it('rechaza un responsable que no es evaluador ni admin', async () => {
    const repos = reposEnMemoria();
    repos.postulacionesDatos.push(postulacion());
    const r = await request(crearApp(repos))
      .patch(`/api/postulaciones/${repos.postulacionesDatos[0].id}/aceptar`)
      .set(como(ANALISTA))
      .send({ responsableId: JEFATURA.id });
    expect(r.status).toBe(400);
    expect(r.body.campos.responsableId).toBeDefined();
    expect(repos.datos).toHaveLength(0);
    expect(repos.postulacionesDatos[0].estado).toBe('Pendiente');
  });

  it('acepta y rechaza solo con rol autorizado', async () => {
    const repos = reposEnMemoria();
    repos.postulacionesDatos.push(postulacion(), postulacion({ id: '40000000-0000-4000-8000-000000000002', correo: 'otro@correo.test' }));
    const app = crearApp(repos);
    expect((await request(app).patch(`/api/postulaciones/${repos.postulacionesDatos[0].id}/aceptar`).set(como(EVALUADORA)).send({ responsableId: EVALUADORA.id })).status).toBe(403);
    const ok = await request(app).patch(`/api/postulaciones/${repos.postulacionesDatos[0].id}/aceptar`).set(como(ANALISTA)).send({ responsableId: EVALUADORA.id });
    expect(ok.body.estado).toBe('Aceptada');
    expect((await request(app).patch(`/api/postulaciones/${repos.postulacionesDatos[1].id}/rechazar`).set(como(ANALISTA))).body.estado).toBe('Rechazada');
  });
});

describe('filtros de preselección', () => {
  const requisicion = {
    id: '60000000-0000-4000-8000-000000000001',
    codigo: 'REQ-TEST',
    titulo: 'Operador de planta',
    plantaId: null,
    plantaNombre: null,
    cargoId: '40000000-0000-4000-8000-000000000001',
    cargo: 'Operador de planta',
    familia: 'Operativo',
    headcount: 1,
    prioridad: 'normal',
    fechaRequerida: null,
    estado: 'publicada',
    solicitanteId: ANALISTA.id,
    solicitanteNombre: ANALISTA.nombre,
    analistaId: ANALISTA.id,
    analistaNombre: ANALISTA.nombre,
    descripcion: '',
    motivoRechazo: null,
    creadoEn: '2026-11-20T00:00:00Z',
    actualizadoEn: '2026-11-20T00:00:00Z',
    filtros: [{ id: 'licencia', pregunta: '¿Tienes licencia vigente?', respuestaEsperada: true, excluyente: true }],
  };

  it('marca no_cumple cuando una respuesta excluyente no coincide', async () => {
    const repos = reposEnMemoria();
    repos.requisiciones.push(requisicion as never);
    const r = await request(await appConM365(repos))
      .post('/api/public/postulaciones')
      .send({
        ...nueva,
        requisicionId: requisicion.id,
        respuestasFiltro: { licencia: false },
      });
    expect(r.status).toBe(201);
    expect(repos.postulacionesDatos[0]).toMatchObject({
      filtroEstado: 'no_cumple',
      respuestasFiltro: { licencia: false },
    });
  });

  it('exige responder todas las preguntas de la vacante', async () => {
    const repos = reposEnMemoria();
    repos.requisiciones.push(requisicion as never);
    const r = await request(await appConM365(repos))
      .post('/api/public/postulaciones')
      .send({ ...nueva, requisicionId: requisicion.id, respuestasFiltro: {} });
    expect(r.status).toBe(400);
  });
});
