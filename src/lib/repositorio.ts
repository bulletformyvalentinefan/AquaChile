// Capa de datos: la UI solo conoce esta interfaz. Si hay credenciales de Supabase
// se usa la base de datos; si no, localStorage con datos de ejemplo.
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { SOLICITUDES_EJEMPLO } from './datos-ejemplo';
import type { Solicitud, SolicitudCambios, SolicitudInput } from './types';

export interface Repositorio {
  modo: 'supabase' | 'local';
  listar(): Promise<Solicitud[]>;
  crear(input: SolicitudInput): Promise<Solicitud>;
  actualizar(id: string, cambios: SolicitudCambios): Promise<Solicitud>;
}

function nuevaSolicitud(input: SolicitudInput, id: string): Solicitud {
  return {
    ...(input as Omit<Solicitud, 'id' | 'creadaEn' | 'estado' | 'fechaEntrevista' | 'fechaEnvio' | 'categoria'>),
    esReferido: input.origen === 'Externo' && input.esReferido,
    id,
    creadaEn: new Date().toISOString(),
    estado: 'Evaluación recibida',
    fechaEntrevista: null,
    fechaEnvio: null,
    categoria: null,
  };
}

// ---------- Local (sin backend) ----------

const CLAVE = 'aquachile.solicitudes';

export function crearRepositorioLocal(storage: Storage = window.localStorage): Repositorio {
  const leer = (): Solicitud[] => {
    try {
      const raw = storage.getItem(CLAVE);
      return raw ? (JSON.parse(raw) as Solicitud[]) : SOLICITUDES_EJEMPLO;
    } catch {
      return SOLICITUDES_EJEMPLO;
    }
  };
  const guardar = (lista: Solicitud[]) => {
    try {
      storage.setItem(CLAVE, JSON.stringify(lista));
    } catch {
      // Sin almacenamiento disponible: los cambios viven solo en memoria.
    }
  };

  return {
    modo: 'local',
    async listar() {
      // Mismo orden que Supabase: más recientes primero.
      return [...leer()].sort((a, b) => b.creadaEn.localeCompare(a.creadaEn));
    },
    async crear(input) {
      const s = nuevaSolicitud(input, crypto.randomUUID());
      guardar([s, ...leer()]);
      return s;
    },
    async actualizar(id, cambios) {
      const lista = leer();
      const actual = lista.find((s) => s.id === id);
      if (!actual) throw new Error('Solicitud no encontrada');
      const actualizada = { ...actual, ...cambios };
      guardar(lista.map((s) => (s.id === id ? actualizada : s)));
      return actualizada;
    },
  };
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
  };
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
    cv_nombre: input.cvNombre,
    descriptor_nombre: input.descriptorNombre,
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
  return fila;
}

export function crearRepositorioSupabase(cliente: SupabaseClient): Repositorio {
  return {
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
  };
}

export function crearRepositorio(): Repositorio {
  const url = import.meta.env.VITE_SUPABASE_URL;
  const key = import.meta.env.VITE_SUPABASE_ANON_KEY;
  return url && key ? crearRepositorioSupabase(createClient(url, key)) : crearRepositorioLocal();
}
