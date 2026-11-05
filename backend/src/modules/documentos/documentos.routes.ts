import express, { Router } from 'express';
import { exigirRol, exigirSesion } from '../../middleware/sesion.js';
import { crearControladorDocumentos } from './documentos.controller.js';
import type { ServicioDocumentos } from './documentos.service.js';

// Se monta en /api: las rutas cuelgan de la solicitud o del documento.
export function rutasDocumentos(servicio: ServicioDocumentos): Router {
  const c = crearControladorDocumentos(servicio);
  const r = Router();
