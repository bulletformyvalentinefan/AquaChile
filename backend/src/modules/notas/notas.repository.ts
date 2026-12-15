// CRUD de notas sobre la colección `notas` de MongoDB.
// Se eligió un modelo de documentos porque las notas son texto libre con
// etiquetas variables, se anexan por solicitud y no necesitan joins.
import { MongoClient, ObjectId, type Collection } from 'mongodb';
import { HttpError } from '../../errores.js';
import type { CambiosNota, NuevaNota, Nota } from './notas.model.js';

export interface RepoNotas {
  listar(solicitudId: string): Promise<Nota[]>; // READ
  obtener(id: string): Promise<Nota | null>; // READ
  crear(datos: NuevaNota): Promise<Nota>; // CREATE
  actualizar(id: string, cambios: CambiosNota): Promise<Nota | null>; // UPDATE
  eliminar(id: string): Promise<boolean>; // DELETE
  cerrar(): Promise<void>;
}

interface DocumentoNota {
  _id: ObjectId;
  solicitudId: string;
  autorId: string;
  autorNombre: string;
  texto: string;
  etiquetas: string[];
  creadoEn: Date;
  actualizadoEn: Date;
}

const aNota = (d: DocumentoNota): Nota => ({
  id: d._id.toHexString(),
  solicitudId: d.solicitudId,
  autorId: d.autorId,
  autorNombre: d.autorNombre,
  texto: d.texto,
  etiquetas: d.etiquetas,
  creadoEn: d.creadoEn.toISOString(),
  actualizadoEn: d.actualizadoEn.toISOString(),
});

export function crearRepoNotas(uri: string, baseDatos: string): RepoNotas {
  let cliente: MongoClient | null = null;
  let coleccion: Collection<DocumentoNota> | null = null;

  // Conexión perezosa: la API arranca aunque MongoDB no esté disponible.
  async function col(): Promise<Collection<DocumentoNota>> {
    if (!uri) throw new HttpError(503, 'MongoDB no está configurado (falta MONGODB_URI)');
    if (!coleccion) {
      cliente = new MongoClient(uri, { serverSelectionTimeoutMS: 5000 });
      await cliente.connect();
      coleccion = cliente.db(baseDatos).collection<DocumentoNota>('notas');
      await coleccion.createIndex({ solicitudId: 1, creadoEn: -1 });
    }
    return coleccion;
  }

  const oid = (id: string) => (ObjectId.isValid(id) && id.length === 24 ? new ObjectId(id) : null);

  return {
    async listar(solicitudId) {
      const docs = await (await col()).find({ solicitudId }).sort({ creadoEn: -1 }).limit(200).toArray();
      return docs.map(aNota);
    },
    async obtener(id) {
      const _id = oid(id);
      if (!_id) return null;
      const doc = await (await col()).findOne({ _id });
      return doc ? aNota(doc) : null;
    },
    async crear(datos) {
      const ahora = new Date();
      const doc: DocumentoNota = { _id: new ObjectId(), ...datos, creadoEn: ahora, actualizadoEn: ahora };
      await (await col()).insertOne(doc);
      return aNota(doc);
    },
    async actualizar(id, cambios) {
      const _id = oid(id);
      if (!_id) return null;
      const doc = await (await col()).findOneAndUpdate(
        { _id },
        { $set: { ...cambios, actualizadoEn: new Date() } },
        { returnDocument: 'after' },
      );
      return doc ? aNota(doc) : null;
    },
    async eliminar(id) {
      const _id = oid(id);
      if (!_id) return false;
      const r = await (await col()).deleteOne({ _id });
      return r.deletedCount === 1;
    },
    async cerrar() {
      await cliente?.close();
      cliente = null;
      coleccion = null;
    },
  };
}
