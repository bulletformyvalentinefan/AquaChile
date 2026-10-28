// Capa de datos: la UI solo conoce esta interfaz. Si hay credenciales de Supabase
// se usa la base de datos + Storage; si no, localStorage con datos de ejemplo.
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { documentosFaltantes, ETIQUETA_DOCUMENTO, mimeDe, nombreDocumento, rutaCarpeta } from './carpetas';
import { SOLICITUDES_EJEMPLO } from './datos-ejemplo';
import { plantillasDe } from './plantillas';
import type { ArchivosSolicitud, Documento, Solicitud, SolicitudCambios, SolicitudInput, TipoDocumento } from './types';

export interface ResultadoCarpeta {
  carpeta: string;
  documentos: Documento[];
  errores: string[]; // vacío = carpeta completa
}

export interface Repositorio {
  modo: 'supabase' | 'local';
  listar(): Promise<Solicitud[]>;
  crear(input: SolicitudInput): Promise<Solicitud>;
  actualizar(id: string, cambios: SolicitudCambios): Promise<Solicitud>;
  listarDocumentos(solicitudId: string): Promise<Documento[]>;
  // Crea la carpeta del candidato con CV, descriptor, informe y pauta. Solo hace
  // lo que falta, así que sirve también para reintentar.
  prepararCarpeta(s: Solicitud, archivos: ArchivosSolicitud): Promise<ResultadoCarpeta>;
  urlDescarga(doc: Documento): Promise<string | null>;
}

export const BUCKET_DOCUMENTOS = 'documentos';
export const BUCKET_PLANTILLAS = 'plantillas';

function nuevaSolicitud(input: SolicitudInput, id: string): Solicitud {
  return {
    id,
    creadaEn: new Date().toISOString(),
    reclutador: input.reclutador as Solicitud['reclutador'],
    candidato: input.candidato.trim(),
    origen: input.origen as Solicitud['origen'],
    familia: input.familia as Solicitud['familia'],
    cargo: input.cargo.trim(),
    ubicacion: input.ubicacion as Solicitud['ubicacion'],
    requiereReferencias: input.requiereReferencias,
    ceco: input.ceco.trim(),
    cvNombre: input.cv?.name ?? '',
    descriptorNombre: input.descriptor?.name ?? '',
    aspectos: input.aspectos.trim(),
    esReferido: input.origen === 'Externo' && input.esReferido,
    estado: 'Evaluación recibida',
    fechaEntrevista: null,
    fechaEnvio: null,
    categoria: null,
    carpeta: null,
  };
}

function mensaje(e: unknown): string {
  return e instanceof Error ? e.message : typeof e === 'object' && e && 'message' in e ? String(e.message) : String(e);
}

// ---------- Local (sin backend) ----------

const CLAVE = 'aquachile.solicitudes';
const CLAVE_DOCS = 'aquachile.documentos';

export function crearRepositorioLocal(storage: Storage = window.localStorage): Repositorio {
  function leerJson<T>(clave: string, porDefecto: T): T {
    try {
      const raw = storage.getItem(clave);
      return raw ? (JSON.parse(raw) as T) : porDefecto;
    } catch {
      return porDefecto;
    }
  }
  function guardarJson(clave: string, valor: unknown) {
    try {
      storage.setItem(clave, JSON.stringify(valor));
    } catch {
      // Sin almacenamiento disponible: los cambios viven solo en memoria.
    }
  }
  const leer = () => leerJson<Solicitud[]>(CLAVE, SOLICITUDES_EJEMPLO);
  const leerDocs = () => leerJson<Documento[]>(CLAVE_DOCS, []);

  const repo: Repositorio = {
    modo: 'local',
    async listar() {
      // Mismo orden que Supabase: más recientes primero.
      return [...leer()].sort((a, b) => b.creadaEn.localeCompare(a.creadaEn));
    },
    async crear(input) {
      const s = nuevaSolicitud(input, crypto.randomUUID());
      guardarJson(CLAVE, [s, ...leer()]);
      return s;
    },
    async actualizar(id, cambios) {
      const lista = leer();
      const actual = lista.find((s) => s.id === id);
      if (!actual) throw new Error('Solicitud no encontrada');
      const actualizada = { ...actual, ...cambios };
      guardarJson(CLAVE, lista.map((s) => (s.id === id ? actualizada : s)));
      return actualizada;
    },
    async listarDocumentos(solicitudId) {
      return leerDocs().filter((d) => d.solicitudId === solicitudId);
    },
    // Sin Storage no hay archivos reales: solo se registra qué habría en la carpeta.
    async prepararCarpeta(s, archivos) {
      const carpeta = s.carpeta ?? rutaCarpeta(s);
      const existentes = await repo.listarDocumentos(s.id);
      const errores: string[] = [];
      const nuevos: Documento[] = [];
      for (const tipo of documentosFaltantes(existentes)) {
        const archivo = tipo === 'cv' || tipo === 'descriptor' ? archivos[tipo] : undefined;
        if ((tipo === 'cv' || tipo === 'descriptor') && !archivo) {
          errores.push(`${ETIQUETA_DOCUMENTO[tipo]}: falta adjuntar el archivo`);
          continue;
        }
        const nombre = nombreDocumento(tipo, archivo?.name);
        nuevos.push({ id: crypto.randomUUID(), solicitudId: s.id, tipo, ruta: `${carpeta}/${nombre}`, nombre, bytes: archivo?.size ?? null, creadoEn: new Date().toISOString() });
      }
      guardarJson(CLAVE_DOCS, [...leerDocs(), ...nuevos]);
      if (!s.carpeta) await repo.actualizar(s.id, { carpeta });
      return { carpeta, documentos: [...existentes, ...nuevos], errores };
    },
    async urlDescarga() {
      return null;
    },
  };
  return repo;
}

// ---------- Supabase ----------

// Fila tal como está en la tabla `solicitudes` (snake_case).
interface FilaSolicitud {
  id: string;
  creada_en: string;
  reclutador: Solicitud['reclutador'];
  candidato: string;
  origen: Solicitud['origen'];
  familia: Solicitud['familia'];
  cargo: string;
  ubicacion: Solicitud['ubicacion'];
  requiere_referencias: boolean;
  ceco: string;
  cv_nombre: string;
  descriptor_nombre: string;
  aspectos: string;
  es_referido: boolean;
  estado: Solicitud['estado'];
  fecha_entrevista: string | null;
  fecha_envio: string | null;
  categoria: Solicitud['categoria'];
  carpeta?: string | null;
}

interface FilaDocumento {
  id: string;
  solicitud_id: string;
  tipo: TipoDocumento;
  ruta: string;
  nombre: string;
  bytes: number | null;
  creado_en: string;
}

export function desdeFila(f: FilaSolicitud): Solicitud {
  return {
    id: f.id,
    creadaEn: f.creada_en,
    reclutador: f.reclutador,
    candidato: f.candidato,
    origen: f.origen,
    familia: f.familia,
    cargo: f.cargo,
    ubicacion: f.ubicacion,
    requiereReferencias: f.requiere_referencias,
    ceco: f.ceco,
    cvNombre: f.cv_nombre,
    descriptorNombre: f.descriptor_nombre,
    aspectos: f.aspectos,
    esReferido: f.es_referido,
    estado: f.estado,
    fechaEntrevista: f.fecha_entrevista,
    fechaEnvio: f.fecha_envio,
    categoria: f.categoria,
    carpeta: f.carpeta ?? null,
  };
}

export function desdeFilaDocumento(f: FilaDocumento): Documento {
  return { id: f.id, solicitudId: f.solicitud_id, tipo: f.tipo, ruta: f.ruta, nombre: f.nombre, bytes: f.bytes, creadoEn: f.creado_en };
}

export function aFilaNueva(input: SolicitudInput) {
  return {
    reclutador: input.reclutador,
    candidato: input.candidato.trim(),
    origen: input.origen,
    familia: input.familia,
    cargo: input.cargo.trim(),
    ubicacion: input.ubicacion,
    requiere_referencias: input.requiereReferencias,
    ceco: input.ceco.trim(),
    cv_nombre: input.cv?.name ?? '',
    descriptor_nombre: input.descriptor?.name ?? '',
    aspectos: input.aspectos.trim(),
    es_referido: input.origen === 'Externo' && input.esReferido,
  };
}

export function aFilaCambios(c: SolicitudCambios) {
  const fila: Partial<FilaSolicitud> = {};
  if (c.estado !== undefined) fila.estado = c.estado;
  if (c.fechaEntrevista !== undefined) fila.fecha_entrevista = c.fechaEntrevista;
  if (c.fechaEnvio !== undefined) fila.fecha_envio = c.fechaEnvio;
  if (c.categoria !== undefined) fila.categoria = c.categoria;
  if (c.carpeta !== undefined) fila.carpeta = c.carpeta;
  return fila;
}

// Un reintento puede encontrar el archivo ya subido: eso no es un error.
function yaExiste(error: { message: string; statusCode?: string | number }): boolean {
  return String(error.statusCode) === '409' || /already exists|duplicate/i.test(error.message);
}

export function crearRepositorioSupabase(cliente: SupabaseClient): Repositorio {
  const docs = () => cliente.storage.from(BUCKET_DOCUMENTOS);

  async function guardarArchivo(tipo: TipoDocumento, carpeta: string, s: Solicitud, archivos: ArchivosSolicitud) {
    if (tipo === 'cv' || tipo === 'descriptor') {
      const archivo = archivos[tipo];
      if (!archivo) throw new Error('falta adjuntar el archivo');
      const nombre = nombreDocumento(tipo, archivo.name);
      const ruta = `${carpeta}/${nombre}`;
      const { error } = await docs().upload(ruta, archivo, { contentType: mimeDe(archivo.name), upsert: false });
      if (error && !yaExiste(error)) throw error;
      return { ruta, nombre, bytes: archivo.size };
    }
    const plantilla = plantillasDe(s.familia)[tipo];
    const nombre = nombreDocumento(tipo);
    const ruta = `${carpeta}/${nombre}`;
    const { error } = await cliente.storage.from(BUCKET_PLANTILLAS).copy(plantilla, ruta, { destinationBucket: BUCKET_DOCUMENTOS });
    if (error && /not found/i.test(error.message)) throw new Error(`no se encontró la plantilla "${plantilla}" en el bucket "${BUCKET_PLANTILLAS}"`);
    if (error && !yaExiste(error)) throw error;
    return { ruta, nombre, bytes: null };
  }

  const repo: Repositorio = {
    modo: 'supabase',
    async listar() {
      const { data, error } = await cliente.from('solicitudes').select('*').order('creada_en', { ascending: false });
      if (error) throw new Error(error.message);
      return (data as FilaSolicitud[]).map(desdeFila);
    },
    async crear(input) {
      const { data, error } = await cliente.from('solicitudes').insert(aFilaNueva(input)).select().single();
      if (error) throw new Error(error.message);
      return desdeFila(data as FilaSolicitud);
    },
    async actualizar(id, cambios) {
      const { data, error } = await cliente.from('solicitudes').update(aFilaCambios(cambios)).eq('id', id).select().single();
      if (error) throw new Error(error.message);
      return desdeFila(data as FilaSolicitud);
    },
    async listarDocumentos(solicitudId) {
      const { data, error } = await cliente.from('documentos').select('*').eq('solicitud_id', solicitudId).order('creado_en');
      if (error) throw new Error(error.message);
      return (data as FilaDocumento[]).map(desdeFilaDocumento);
    },
    async prepararCarpeta(s, archivos) {
      const carpeta = s.carpeta ?? rutaCarpeta(s);
      const existentes = await repo.listarDocumentos(s.id);
      const errores: string[] = [];
      const nuevos: Documento[] = [];

      for (const tipo of documentosFaltantes(existentes)) {
        try {
          const { ruta, nombre, bytes } = await guardarArchivo(tipo, carpeta, s, archivos);
          const { data, error } = await cliente
            .from('documentos')
            .insert({ solicitud_id: s.id, tipo, ruta, nombre, bytes })
            .select()
            .single();
          if (error) throw error;
          nuevos.push(desdeFilaDocumento(data as FilaDocumento));
        } catch (e) {
          errores.push(`${ETIQUETA_DOCUMENTO[tipo]}: ${mensaje(e)}`);
        }
      }

      if (!s.carpeta) {
        try {
          await repo.actualizar(s.id, { carpeta });
        } catch (e) {
          errores.push(`Carpeta: ${mensaje(e)}`);
        }
      }
      return { carpeta, documentos: [...existentes, ...nuevos], errores };
    },
    async urlDescarga(doc) {
      const { data, error } = await docs().createSignedUrl(doc.ruta, 300, { download: doc.nombre });
      if (error) throw new Error(error.message);
      return data.signedUrl;
    },
  };
  return repo;
}

// Un solo cliente por pestaña: StrictMode inicializa el estado dos veces y
// cada createClient extra registra otra instancia de Auth.
let clienteSupabase: SupabaseClient | null = null;

export function crearRepositorio(): Repositorio {
  const url = import.meta.env.VITE_SUPABASE_URL;
  const key = import.meta.env.VITE_SUPABASE_ANON_KEY;
  if (!url || !key) return crearRepositorioLocal();
  clienteSupabase ??= createClient(url, key);
  return crearRepositorioSupabase(clienteSupabase);
}
