import express, { Router } from 'express';
import { exigirRol, exigirSesion } from '../../middleware/sesion.js';
import { crearControladorDocumentos } from './documentos.controller.js';
import type { ServicioDocumentos } from './documentos.service.js';

// Se monta en /api: las rutas cuelgan de la solicitud o del documento.
export function rutasDocumentos(servicio: ServicioDocumentos): Router {
  const c = crearControladorDocumentos(servicio);
  const r = Router();
  r.get('/solicitudes/:id/documentos', exigirSesion, c.listar);
  r.put(
    '/solicitudes/:id/documentos/:tipo',
    exigirRol('admin', 'analista', 'evaluador'),
    express.raw({ type: 'application/octet-stream', limit: '5mb' }),
    c.subir,
  );
  r.get('/documentos/:id/download', exigirSesion, c.descargar);
  return r;
}
