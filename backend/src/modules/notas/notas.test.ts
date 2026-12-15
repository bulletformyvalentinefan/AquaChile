import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { crearApp } from '../../app.js';
import { ANALISTA, EVALUADORA, como, reposEnMemoria, solicitud } from '../../test/fakes.js';

const SOLICITUD = solicitud().id;

describe('Notas (MongoDB): CRUD', () => {
  it('crea, lista, actualiza y elimina una nota', async () => {
    const app = crearApp(reposEnMemoria());
    const creada = await request(app).post('/api/notas').set(como(ANALISTA)).send({ solicitudId: SOLICITUD, texto: 'Llamar al candidato', etiquetas: ['Urgente', 'urgente'] });
    expect(creada.status).toBe(201);
    expect(creada.body.etiquetas).toEqual(['urgente']);
    expect(creada.body.autorNombre).toBe(ANALISTA.nombre);

    const lista = await request(app).get(`/api/notas?solicitudId=${SOLICITUD}`).set(como());
    expect(lista.body).toHaveLength(1);

    const editada = await request(app).put(`/api/notas/${creada.body.id}`).set(como(ANALISTA)).send({ texto: 'Ya llamé' });
    expect(editada.status).toBe(200);
    expect(editada.body.texto).toBe('Ya llamé');

    const borrada = await request(app).delete(`/api/notas/${creada.body.id}`).set(como(ANALISTA));
    expect(borrada.status).toBe(204);
    expect((await request(app).get(`/api/notas?solicitudId=${SOLICITUD}`).set(como())).body).toEqual([]);
  });

  it('solo el autor o un admin modifica una nota', async () => {
    const app = crearApp(reposEnMemoria());
    const { body } = await request(app).post('/api/notas').set(como(ANALISTA)).send({ solicitudId: SOLICITUD, texto: 'Nota de Ana' });
    const r = await request(app).delete(`/api/notas/${body.id}`).set(como(EVALUADORA));
    expect(r.status).toBe(403);
  });

  it('valida el texto y el id', async () => {
    const app = crearApp(reposEnMemoria());
    expect((await request(app).post('/api/notas').set(como()).send({ solicitudId: SOLICITUD, texto: 'a' })).status).toBe(400);
    expect((await request(app).delete('/api/notas/xyz').set(como())).status).toBe(404);
  });
});
