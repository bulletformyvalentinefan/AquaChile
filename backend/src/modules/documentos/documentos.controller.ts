import type { RequestHandler } from 'express';
import { z } from 'zod';
import { noEncontrado } from '../../errores.js';
import type { Usuario } from '../usuarios/usuarios.repository.js';
import { TIPOS_DOCUMENTO } from './documentos.model.js';
import type { ServicioDocumentos } from './documentos.service.js';

const idSchema = z.uuid();
const tipoSchema = z.enum(TIPOS_DOCUMENTO);

function leerId(id: unknown, entidad: string): string {
  const r = idSchema.safeParse(id);
  if (!r.success) throw noEncontrado(entidad);
  return r.data;
}

// Las cabeceras llegan percent-encoded desde el cliente.
function cabecera(req: Parameters<RequestHandler>[0], nombre: string): string {
  const valor = req.get(nombre) ?? '';
  try {
    return decodeURIComponent(valor);
  } catch {
    return valor;
  }
}

export function crearControladorDocumentos(servicio: ServicioDocumentos) {
  const listar: RequestHandler = async (req, res) => {
