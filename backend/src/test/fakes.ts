// Repositorios en memoria para testear servicios y rutas sin base de datos.
import type { Repositorios } from '../app.js';
import type { Candidato } from '../modules/candidatos/candidatos.model.js';
import type { Solicitud } from '../modules/solicitudes/solicitudes.model.js';
import type { Usuario } from '../modules/usuarios/usuarios.repository.js';

export const EVALUADORA: Usuario = { id: '00000000-0000-4000-8000-000000000003', nombre: 'Elena Evaluadora', correo: 'e@demo.cl', rol: 'evaluador' };
export const ANALISTA: Usuario = { id: '00000000-0000-4000-8000-000000000002', nombre: 'Ana Analista', correo: 'a@demo.cl', rol: 'analista' };

export const CANDIDATO: Candidato = {
  id: '10000000-0000-4000-8000-000000000001',
  nombre: 'Pedro Ficticio',
  correo: 'pedro@correo.test',
  telefono: '+56 9 1111 1111',
  cargo: 'Operador de planta',
  familia: 'Operativo',
  creadoEn: '2026-10-01T00:00:00Z',
  actualizadoEn: '2026-10-01T00:00:00Z',
};

export function solicitud(extra: Partial<Solicitud> = {}): Solicitud {
  return {
    id: '20000000-0000-4000-8000-000000000001',
    candidatoId: CANDIDATO.id,
    candidatoNombre: CANDIDATO.nombre,
    cargo: 'Operador de planta',
    familia: 'Operativo',
    fechaSolicitud: '2026-10-01',
    estado: 'Pendiente',
    responsableId: null,
    responsableNombre: null,
    observaciones: '',
    creadoEn: '2026-10-01T00:00:00Z',
    actualizadoEn: '2026-10-01T00:00:00Z',
    ...extra,
  };
}

export function reposEnMemoria(inicial: Solicitud[] = []): Repositorios & { datos: Solicitud[] } {
  const datos = [...inicial];
  const usuarios = [EVALUADORA, ANALISTA];
  let n = datos.length;
  return {
    datos,
    candidatos: {
      listar: async () => [CANDIDATO],
      obtener: async (id) => (id === CANDIDATO.id ? CANDIDATO : null),
    },
    usuarios: {
      listar: async (rol) => usuarios.filter((u) => !rol || u.rol === rol),
      obtener: async (id) => usuarios.find((u) => u.id === id) ?? null,
    },
    solicitudes: {
      listar: async (f) => datos.filter((s) => !f.estado || s.estado === f.estado),
      obtener: async (id) => datos.find((s) => s.id === id) ?? null,
      async crear(d) {
        n += 1;
        const s = solicitud({
          ...d,
          id: `20000000-0000-4000-8000-${String(n).padStart(12, '0')}`,
          fechaSolicitud: d.fechaSolicitud ?? '2026-10-28',
          responsableId: d.responsableId ?? null,
          responsableNombre: usuarios.find((u) => u.id === d.responsableId)?.nombre ?? null,
        });
        datos.push(s);
        return s;
      },
      async actualizar(id, cambios) {
        const i = datos.findIndex((s) => s.id === id);
        if (i < 0) return null;
        datos[i] = { ...datos[i], ...(cambios as Partial<Solicitud>) };
        return datos[i];
      },
    },
  };
}
