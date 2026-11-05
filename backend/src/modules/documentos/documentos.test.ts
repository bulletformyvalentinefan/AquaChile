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
