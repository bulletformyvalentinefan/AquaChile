import type { RequestHandler } from 'express';
import { z } from 'zod';
import { HttpError, noEncontrado } from '../../errores.js';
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

// Las cabeceras llegan percent-encoded desde el cliente. Se eliminan saltos
// de línea y caracteres de control para no contaminar logs ni cabeceras Graph.
function cabecera(req: Parameters<RequestHandler>[0], nombre: string): string {
  const valor = req.get(nombre) ?? '';
  try {
    return decodeURIComponent(valor).replace(/[\u0000-\u001f\u007f]/g, ' ').trim();
  } catch {
    return valor.replace(/[\u0000-\u001f\u007f]/g, ' ').trim();
  }
}

// Solo se redirige a destinos HTTPS de confianza (SharePoint/Teams). Evita
// open redirect y enlaces `http://` guardados en la base.
const HOSTS_CONFIABLES = [/\.sharepoint\.com$/i, /sharepoint\.com$/i, /teams\.microsoft\.com$/i, /\.google\.com$/i];

function enlaceConfiable(url: string): boolean {
  try {
    const u = new URL(url);
    return u.protocol === 'https:' && HOSTS_CONFIABLES.some((re) => re.test(u.hostname));
  } catch {
    return false;
  }
}

export function crearControladorDocumentos(servicio: ServicioDocumentos) {
  const usuario = (res: Parameters<RequestHandler>[1]) => res.locals.usuario as Usuario | undefined;

  const listar: RequestHandler = async (req, res) => {
    res.json(await servicio.listar(leerId(req.params.id, 'Solicitud'), usuario(res)));
  };

  const subir: RequestHandler = async (req, res) => {
    const tipo = tipoSchema.parse(req.params.tipo);
    const actual = usuario(res);
    if (actual?.rol === 'evaluador' && tipo !== 'entrevista') {
      throw new HttpError(403, 'El evaluador solo puede subir la entrevista');
    }
    const contenido = Buffer.isBuffer(req.body) ? req.body : Buffer.alloc(0);
    const documento = await servicio.subir(
      leerId(req.params.id, 'Solicitud'),
      tipo,
      { nombre: cabecera(req, 'x-nombre-archivo'), mime: cabecera(req, 'x-mime'), contenido },
      (res.locals.usuario as Usuario).id,
      actual,
    );
    res.status(201).json(documento);
  };

  const descargar: RequestHandler = async (req, res) => {
    const { documento, archivo } = await servicio.descargar(leerId(req.params.id, 'Documento'), usuario(res));
    if (archivo) {
      const nombre = documento.nombreOriginal.replace(/["\\\r\n]/g, ' ').trim() || 'documento';
      res.set('Cache-Control', 'no-store');
      res.set('Content-Type', archivo.mime || documento.mime);
      res.set('Content-Length', String(archivo.contenido.length));
      res.set('Content-Disposition', `attachment; filename*=UTF-8''${encodeURIComponent(nombre)}`);
      res.send(Buffer.from(archivo.contenido));
      return;
    }
    if (!documento.url) throw noEncontrado('Documento');
    if (!enlaceConfiable(documento.url)) {
      res.status(400).json({ error: 'Enlace de documento inválido' });
      return;
    }
    res.set('Cache-Control', 'no-store');
    res.redirect(documento.url);
  };

  return { listar, subir, descargar };
}
