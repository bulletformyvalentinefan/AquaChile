import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { crearApp } from '../../app.js';
import { CANDIDATO, EVALUADORA, ANALISTA, como, reposEnMemoria, solicitud } from '../../test/fakes.js';
import { crearSolicitudSchema, transicionPermitida } from './solicitudes.model.js';

const nueva = { candidatoId: CANDIDATO.id, cargo: 'Operador de planta', familia: 'Operativo' };

describe('reglas de estado', () => {
  it('avanza Pendiente → En proceso → Finalizada', () => {
    expect(transicionPermitida('Pendiente', 'En proceso')).toBe(true);
    expect(transicionPermitida('En proceso', 'Finalizada')).toBe(true);
  });
  it('no salta pasos ni reabre una finalizada', () => {
    expect(transicionPermitida('Pendiente', 'Finalizada')).toBe(false);
    expect(transicionPermitida('Finalizada', 'En proceso')).toBe(false);
    expect(transicionPermitida('Finalizada', 'Pendiente')).toBe(false);
  });
  it('permite devolver a Pendiente una en proceso', () => {
    expect(transicionPermitida('En proceso', 'Pendiente')).toBe(true);
  });
});

describe('validación de la solicitud', () => {
  it('limpia espacios y pone observaciones vacías por defecto', () => {
    const d = crearSolicitudSchema.parse({ ...nueva, cargo: '  Operador  ' });
    expect(d.cargo).toBe('Operador');
    expect(d.observaciones).toBe('');
  });
});

describe('API /api/solicitudes', () => {
  it('GET lista y filtra por estado', async () => {
    const app = crearApp(reposEnMemoria([solicitud(), solicitud({ id: '20000000-0000-4000-8000-000000000099', estado: 'Finalizada' })]));
    const todas = await request(app).get('/api/solicitudes').set(como());
    expect(todas.status).toBe(200);
    expect(todas.body).toHaveLength(2);
    const finalizadas = await request(app).get('/api/solicitudes?estado=Finalizada').set(como());
    expect(finalizadas.body).toHaveLength(1);
  });

  it('GET rechaza filtros inválidos', async () => {
    const r = await request(crearApp(reposEnMemoria())).get('/api/solicitudes?estado=Cualquiera').set(como());
    expect(r.status).toBe(400);
    expect(r.body.campos.estado).toBeDefined();
  });

  it('POST crea en estado Pendiente', async () => {
    const r = await request(crearApp(reposEnMemoria()))
      .post('/api/solicitudes')
      .set(como())
      .send({ ...nueva, responsableId: EVALUADORA.id });
    expect(r.status).toBe(201);
    expect(r.body).toMatchObject({ estado: 'Pendiente', candidatoId: CANDIDATO.id, responsableNombre: EVALUADORA.nombre });
  });

  it('POST devuelve los campos inválidos', async () => {
    const r = await request(crearApp(reposEnMemoria())).post('/api/solicitudes').set(como()).send({ cargo: '', familia: 'Inventada' });
    expect(r.status).toBe(400);
    expect(Object.keys(r.body.campos).sort()).toEqual(['candidatoId', 'cargo', 'familia']);
  });

  it('POST rechaza candidato inexistente', async () => {
    const r = await request(crearApp(reposEnMemoria()))
      .post('/api/solicitudes')
      .set(como())
      .send({ ...nueva, candidatoId: '10000000-0000-4000-8000-000000000999' });
    expect(r.status).toBe(400);
    expect(r.body.campos.candidatoId).toBe('El candidato no existe');
  });

  it('POST rechaza un responsable que no es evaluador', async () => {
    const r = await request(crearApp(reposEnMemoria())).post('/api/solicitudes').set(como()).send({ ...nueva, responsableId: ANALISTA.id });
    expect(r.status).toBe(400);
    expect(r.body.campos.responsableId).toMatch(/evaluador/);
  });

  it('GET /:id responde 404 si no existe o el id es inválido', async () => {
    const app = crearApp(reposEnMemoria());
    expect((await request(app).get('/api/solicitudes/20000000-0000-4000-8000-000000000555').set(como())).status).toBe(404);
    expect((await request(app).get('/api/solicitudes/abc').set(como())).status).toBe(404);
  });

  it('PATCH estado exige responsable para pasar a En proceso', async () => {
    const app = crearApp(reposEnMemoria([solicitud()]));
    const r = await request(app).patch(`/api/solicitudes/${solicitud().id}/estado`).set(como(EVALUADORA)).send({ estado: 'En proceso' });
    expect(r.status).toBe(409);
    expect(r.body.error).toMatch(/responsable/);
  });

  it('PATCH estado avanza y bloquea saltos', async () => {
    const app = crearApp(reposEnMemoria([solicitud({ responsableId: EVALUADORA.id })]));
    const id = solicitud().id;
    expect((await request(app).patch(`/api/solicitudes/${id}/estado`).set(como(EVALUADORA)).send({ estado: 'Finalizada' })).status).toBe(409);
    const r = await request(app).patch(`/api/solicitudes/${id}/estado`).set(como(EVALUADORA)).send({ estado: 'En proceso' });
    expect(r.status).toBe(200);
    expect(r.body.estado).toBe('En proceso');
  });

  it('PUT edita responsable y observaciones, pero no una finalizada', async () => {
    const repos = reposEnMemoria([solicitud(), solicitud({ id: '20000000-0000-4000-8000-000000000099', estado: 'Finalizada' })]);
    const app = crearApp(repos);
    const ok = await request(app)
      .put(`/api/solicitudes/${solicitud().id}`)
      .set(como())
      .send({ responsableId: EVALUADORA.id, observaciones: 'Nota' });
    expect(ok.status).toBe(200);
    expect(ok.body).toMatchObject({ responsableId: EVALUADORA.id, observaciones: 'Nota' });
    const bloqueada = await request(app)
      .put('/api/solicitudes/20000000-0000-4000-8000-000000000099')
      .set(como())
      .send({ observaciones: 'x' });
    expect(bloqueada.status).toBe(409);
  });

  it('PUT sin cambios responde 400', async () => {
    const r = await request(crearApp(reposEnMemoria([solicitud()])))
      .put(`/api/solicitudes/${solicitud().id}`)
      .set(como())
      .send({});
    expect(r.status).toBe(400);
  });
});

describe('API general', () => {
  it('responde salud, catálogos de apoyo y 404', async () => {
    const app = crearApp(reposEnMemoria());
    expect((await request(app).get('/api/salud')).body).toEqual({ ok: true });
    expect((await request(app).get('/api/usuarios?rol=evaluador').set(como())).body).toEqual([EVALUADORA]);
    expect((await request(app).get('/api/candidatos').set(como())).body).toHaveLength(1);
    expect((await request(app).get('/api/no-existe')).status).toBe(404);
  });

  it('el dashboard sigue pendiente', async () => {
    const app = crearApp(reposEnMemoria());
    expect((await request(app).get('/api/dashboard').set(como())).status).toBe(501);
  });
});
