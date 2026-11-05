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
    res.json(await servicio.listar(leerId(req.params.id, 'Solicitud')));
  };

  const subir: RequestHandler = async (req, res) => {
    const contenido = Buffer.isBuffer(req.body) ? req.body : Buffer.alloc(0);
    const documento = await servicio.subir(
      leerId(req.params.id, 'Solicitud'),
      tipoSchema.parse(req.params.tipo),
      { nombre: cabecera(req, 'x-nombre-archivo'), mime: cabecera(req, 'x-mime'), contenido },
      (res.locals.usuario as Usuario).id,
    );
    res.status(201).json(documento);
  };

  const descargar: RequestHandler = async (req, res) => {
    const documento = await servicio.obtener(leerId(req.params.id, 'Documento'));
    if (documento.url) {
      res.redirect(documento.url);
      return;
    }
    const ascii = documento.nombreOriginal.replace(/[^\x20-\x7E]/g, '_').replace(/"/g, '');
    res.setHeader('Content-Type', documento.mime);
    res.setHeader('Content-Disposition', `attachment; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(documento.nombreOriginal)}`);
    res.send(documento.contenido);
  };

  return { listar, subir, descargar };
}
