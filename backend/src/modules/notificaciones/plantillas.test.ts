import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { crearApp } from '../../app.js';
import { ADMIN, ANALISTA, JEFATURA, como, reposEnMemoria } from '../../test/fakes.js';
import { construirMensaje } from './notificaciones.plantillas.js';

describe('plantillas de comunicación', () => {
  it('lista, guarda y restaura una plantilla', async () => {
    const repos = reposEnMemoria();
    const app = crearApp(repos);

    const lista = await request(app).get('/api/plantillas').set(como(ANALISTA));
    expect(lista.status).toBe(200);
    const base = lista.body.find((p: { clave: string }) => p.clave === 'postulacion_recibida');
    expect(base).toMatchObject({ personalizada: false, variables: expect.arrayContaining(['nombre', 'cargo']) });

    const guardada = await request(app)
      .put('/api/plantillas/postulacion_recibida')
      .set(como(ANALISTA))
      .send({ asunto: 'Hola {{nombre}}', cuerpo: 'Postulaste a {{cargo}}.' });
    expect(guardada.status).toBe(200);
    expect(guardada.body).toMatchObject({ clave: 'postulacion_recibida', asunto: 'Hola {{nombre}}' });

    const actualizada = await request(app).get('/api/plantillas').set(como(ANALISTA));
    expect(actualizada.body.find((p: { clave: string }) => p.clave === 'postulacion_recibida').personalizada).toBe(true);

    expect((await request(app).delete('/api/plantillas/postulacion_recibida').set(como(ANALISTA))).status).toBe(204);
  });

  it('solo admin y analista administran plantillas', async () => {
    const app = crearApp(reposEnMemoria());
    expect((await request(app).get('/api/plantillas').set(como(JEFATURA))).status).toBe(403);
    expect((await request(app).put('/api/plantillas/postulacion_recibida').set(como(ADMIN)).send({ asunto: 'x', cuerpo: 'y' })).status).toBe(200);
  });

  it('interpola variables en una plantilla personalizada', () => {
    const mensaje = construirMensaje('postulacion_recibida', { nombre: 'Ana', cargo: 'Operador', codigo: 'ABC123' }, {
      asunto: 'Hola {{nombre}}',
      cuerpo: 'Postulaste a {{ cargo }}. Código {{codigo}}.',
    });
    expect(mensaje).toEqual({ asunto: 'Hola Ana', cuerpo: 'Postulaste a Operador. Código ABC123.' });
  });
});
