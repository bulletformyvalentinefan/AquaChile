import request from 'supertest';
import { describe, expect, it } from 'vitest';
import * as XLSX from 'xlsx';
import { crearApp } from '../../app.js';
import { ANALISTA, JEFATURA, como, documento, reposEnMemoria, solicitud } from '../../test/fakes.js';

function subir(app: ReturnType<typeof crearApp>, solicitudId: string, tipo: string, nombre: string, contenido: Buffer | string, usuario = ANALISTA) {
  return request(app)
    .put(`/api/solicitudes/${solicitudId}/documentos/${tipo}`)
    .set(como(usuario))
    .set('Content-Type', 'application/octet-stream')
    .set('x-nombre-archivo', encodeURIComponent(nombre))
    .set('x-mime', 'text/plain')
    .send(contenido);
}

describe('documentos', () => {
  it('sube, lista y descarga un documento de la solicitud', async () => {
    const repos = reposEnMemoria([solicitud()]);
    const app = crearApp(repos);
    const id = repos.datos[0].id;

    const subida = await subir(app, id, 'cv', 'cv de prueba.pdf', 'hola');
    expect(subida.status).toBe(201);
    expect(subida.body).toMatchObject({ tipo: 'cv', nombreOriginal: 'cv de prueba.pdf', bytes: 4 });
    expect(subida.body).not.toHaveProperty('contenido');

    const lista = await request(app).get(`/api/solicitudes/${id}/documentos`).set(como());
    expect(lista.status).toBe(200);
    expect(lista.body).toHaveLength(1);

    const descarga = await request(app).get(`/api/documentos/${subida.body.id}/download`).set(como());
    expect(descarga.status).toBe(200);
    expect(descarga.text).toBe('hola');
  });

  it('reemplaza el documento del mismo tipo', async () => {
    const repos = reposEnMemoria([solicitud()]);
    const app = crearApp(repos);
    const id = repos.datos[0].id;

    await subir(app, id, 'cv', 'cv.pdf', 'uno');
    await subir(app, id, 'cv', 'cv nuevo.pdf', 'dos');

    const lista = await request(app).get(`/api/solicitudes/${id}/documentos`).set(como());
    expect(lista.body).toHaveLength(1);
    expect(lista.body[0]).toMatchObject({ nombreOriginal: 'cv nuevo.pdf', bytes: 3 });
  });

  it('redirige al enlace cuando el documento es externo', async () => {
    const repos = reposEnMemoria([solicitud()]);
    repos.documentosDatos.push(documento({
      solicitudId: repos.datos[0].id,
      url: 'https://example.com/cv.pdf',
      contenido: null,
      mime: 'text/uri-list',
      bytes: 0,
    }));
    const r = await request(crearApp(repos))
      .get(`/api/documentos/${repos.documentosDatos[0].id}/download`)
      .set(como());
    expect(r.status).toBe(302);
    expect(r.headers.location).toBe('https://example.com/cv.pdf');
  });

  it('extrae el texto del Excel para el asistente', async () => {
    const libro = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(libro, XLSX.utils.aoa_to_sheet([['Cargo', 'Operador']]), 'Escalas');
    const buffer = XLSX.write(libro, { type: 'buffer', bookType: 'xlsx' }) as Buffer;

    const repos = reposEnMemoria([solicitud()]);
    const r = await subir(crearApp(repos), repos.datos[0].id, 'informe', 'informe.xlsx', buffer);
    expect(r.status).toBe(201);
    expect(repos.documentosDatos[0].textoExtraido).toContain('Operador');
  });

  it('rechaza un formato que no corresponde al tipo', async () => {
    const repos = reposEnMemoria([solicitud()]);
    const r = await subir(crearApp(repos), repos.datos[0].id, 'cv', 'cv.txt', 'hola');
    expect(r.status).toBe(400);
    expect(r.body.error).toContain('Formato no permitido');
  });

  it('rechaza archivos vacíos y de más de 5 MB', async () => {
    const repos = reposEnMemoria([solicitud()]);
    const app = crearApp(repos);
    const id = repos.datos[0].id;

    expect((await subir(app, id, 'cv', 'vacio.pdf', '')).status).toBe(400);
    expect((await subir(app, id, 'cv', 'grande.pdf', Buffer.alloc(5 * 1024 * 1024 + 1))).status).toBe(413);
  });

  it('solo analista, evaluador o admin pueden subir', async () => {
    const repos = reposEnMemoria([solicitud()]);
    const r = await subir(crearApp(repos), repos.datos[0].id, 'cv', 'cv.pdf', 'hola', JEFATURA);
    expect(r.status).toBe(403);
  });

  it('exige sesión para listar y descargar', async () => {
    const repos = reposEnMemoria([solicitud()]);
    const app = crearApp(repos);
    expect((await request(app).get(`/api/solicitudes/${repos.datos[0].id}/documentos`)).status).toBe(401);
  });
});
