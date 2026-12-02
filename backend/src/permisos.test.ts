// Alcance por rol en los listados y APIs relacionadas con el panel.
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { crearApp } from './app.js';
import { ADMIN, ANALISTA, EVALUADORA, JEFATURA, como, postulacion, reposEnMemoria, solicitud } from './test/fakes.js';

const OTRA = '00000000-0000-4000-8000-000000000099';

function appConDatos() {
  const repos = reposEnMemoria([
    solicitud({ id: '20000000-0000-4000-8000-000000000001', responsableId: EVALUADORA.id }),
    solicitud({ id: '20000000-0000-4000-8000-000000000002', responsableId: OTRA }),
  ]);
  repos.postulacionesDatos.push(postulacion());
  return crearApp(repos);
}

describe('alcance por rol', () => {
  it('el evaluador solo ve sus solicitudes y no puede abrir las ajenas', async () => {
    const app = appConDatos();
    const lista = await request(app).get('/api/solicitudes').set(como(EVALUADORA));
    expect(lista.status).toBe(200);
    expect(lista.body.map((s: { id: string }) => s.id)).toEqual(['20000000-0000-4000-8000-000000000001']);

    expect((await request(app).get('/api/solicitudes/20000000-0000-4000-8000-000000000002').set(como(EVALUADORA))).status).toBe(404);
  });

  it.each([
    ['/api/estadisticas', EVALUADORA],
    ['/api/estadisticas', JEFATURA],
    ['/api/usuarios', EVALUADORA],
    ['/api/m365/estado', EVALUADORA],
    ['/api/m365/estado', JEFATURA],
  ])('%s bloquea a %s', async (ruta, usuario) => {
    expect((await request(appConDatos()).get(ruta).set(como(usuario))).status).toBe(403);
  });

  it('evaluador y jefatura pueden listar candidatos; jefatura además postulaciones', async () => {
    const app = appConDatos();
    for (const usuario of [EVALUADORA, JEFATURA]) {
      expect((await request(app).get('/api/candidatos').set(como(usuario))).status).toBe(200);
    }
    expect((await request(app).get('/api/postulaciones').set(como(JEFATURA))).status).toBe(200);
    expect((await request(app).get('/api/postulaciones').set(como(EVALUADORA))).status).toBe(403);
  });

  it('evaluador y jefatura acceden a su asistente y a las solicitudes de lectura', async () => {
    const app = appConDatos();
    expect((await request(app).get('/api/asistente/identidad').set(como(EVALUADORA))).status).toBe(200);
    expect((await request(app).get('/api/asistente/conversaciones').set(como(EVALUADORA))).status).toBe(200);
    expect((await request(app).get('/api/asistente/identidad').set(como(JEFATURA))).status).toBe(200);
    expect((await request(app).get('/api/asistente/conversaciones').set(como(JEFATURA))).status).toBe(200);
    expect((await request(app).get('/api/solicitudes').set(como(JEFATURA))).status).toBe(200);
  });

  it('el evaluador solo abre contexto de sus propias solicitudes', async () => {
    const app = appConDatos();
    const propia = await request(app)
      .post('/api/asistente/conversaciones')
      .set(como(EVALUADORA))
      .send({ solicitudId: '20000000-0000-4000-8000-000000000001' });
    expect(propia.status).toBe(200);

    const ajena = await request(app)
      .post('/api/asistente/conversaciones')
      .set(como(EVALUADORA))
      .send({ solicitudId: '20000000-0000-4000-8000-000000000002' });
    expect(ajena.status).toBe(404);
  });

  it('el analista conserva el alcance global', async () => {
    const app = appConDatos();
    expect((await request(app).get('/api/solicitudes').set(como(ANALISTA))).body).toHaveLength(2);
    expect((await request(app).get('/api/postulaciones').set(como(ANALISTA))).status).toBe(200);
  });

  it('la auditoría global la ven admin y jefatura, no el evaluador', async () => {
    const repos = reposEnMemoria([solicitud()]);
    repos.eventos.push({
      id: 'f0000000-0000-4000-8000-000000000001',
      actorId: ANALISTA.id,
      actorNombre: ANALISTA.nombre,
      actorRol: 'analista',
      entidad: 'solicitud',
      entidadId: repos.datos[0].id,
      accion: 'estado_cambiado',
      datos: { estado: 'En proceso', observaciones: 'privado' },
      creadoEn: '2026-11-20T00:00:00Z',
    });
    const app = crearApp(repos);
    expect((await request(app).get('/api/auditoria').set(como(ANALISTA))).status).toBe(403);
    expect((await request(app).get('/api/auditoria').set(como(EVALUADORA))).status).toBe(403);
    expect((await request(app).get('/api/auditoria').set(como(ADMIN))).status).toBe(200);

    const jefatura = await request(app).get('/api/auditoria').set(como(JEFATURA));
    expect(jefatura.status).toBe(200);
    expect(jefatura.body[0].datos.observaciones).toBeUndefined();
  });

  it('la jefatura ve todas las requisiciones pero solo edita las suyas', async () => {
    const app = appConDatos();
    const cuerpo = { titulo: 'Operador de planta', cargo: 'Operador de planta', familia: 'Operativo' };
    const propia = await request(app).post('/api/requisiciones').set(como(JEFATURA)).send(cuerpo);
    const ajena = await request(app).post('/api/requisiciones').set(como(ANALISTA)).send(cuerpo);
    expect(propia.status).toBe(201);
    expect(ajena.status).toBe(201);

    const lista = await request(app).get('/api/requisiciones').set(como(JEFATURA));
    expect(lista.body.map((r: { id: string }) => r.id)).toEqual(expect.arrayContaining([propia.body.id, ajena.body.id]));
    expect((await request(app).get(`/api/requisiciones/${ajena.body.id}`).set(como(JEFATURA))).status).toBe(200);
    expect((await request(app).put(`/api/requisiciones/${ajena.body.id}`).set(como(JEFATURA)).send(cuerpo)).status).toBe(403);
    expect((await request(app).put(`/api/requisiciones/${propia.body.id}`).set(como(JEFATURA)).send(cuerpo)).status).toBe(200);
  });
});
