// Repositorios en memoria para testear servicios y rutas sin base de datos.
import type { Repositorios } from '../app.js';
import type { CambiosCandidato, Candidato } from '../modules/candidatos/candidatos.model.js';
import type { CambiosEvaluacion, Evaluacion, NuevaEvaluacion } from '../modules/evaluaciones/evaluaciones.model.js';
import type { NuevaPostulacion, Postulacion } from '../modules/postulaciones/postulaciones.model.js';
import type { Solicitud } from '../modules/solicitudes/solicitudes.model.js';
import type { Usuario } from '../modules/usuarios/usuarios.repository.js';

export const EVALUADORA: Usuario = { id: '00000000-0000-4000-8000-000000000003', nombre: 'Elena Evaluadora', correo: 'evaluador@demo.cl', rol: 'evaluador' };
export const ANALISTA: Usuario = { id: '00000000-0000-4000-8000-000000000002', nombre: 'Ana Analista', correo: 'analista@demo.cl', rol: 'analista' };
export const ADMIN: Usuario = { id: '00000000-0000-4000-8000-000000000001', nombre: 'Administrador', correo: 'admin@demo.cl', rol: 'admin' };
export const JEFATURA: Usuario = { id: '00000000-0000-4000-8000-000000000005', nombre: 'Julia Jefatura', correo: 'jefatura@demo.cl', rol: 'jefatura' };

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

// Cabecera de sesión para las peticiones autenticadas en los tests.
export function como(usuario: Usuario = ANALISTA) {
  return { 'x-usuario-id': usuario.id };
}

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

export function evaluacion(extra: Partial<Evaluacion> = {}): Evaluacion {
  return {
    id: '30000000-0000-4000-8000-000000000001',
    solicitudId: '20000000-0000-4000-8000-000000000001',
    fechaEvaluacion: '2026-10-05',
    resultado: 'Recomendado',
    observaciones: '',
    estado: 'Borrador',
    creadoEn: '2026-10-05T00:00:00Z',
    actualizadoEn: '2026-10-05T00:00:00Z',
    ...extra,
  };
}

export function postulacion(extra: Partial<Postulacion> = {}): Postulacion {
  return {
    id: '40000000-0000-4000-8000-000000000001',
    nombre: 'Camila Postulante',
    correo: 'camila@correo.test',
    telefono: '+56 9 7777 7777',
    cargo: 'Operador/a de planta',
    familia: 'Operativo',
    mensaje: 'Me interesa trabajar en la planta.',
    cvUrl: null,
    estado: 'Pendiente',
    consentimientoEn: '2026-10-20T00:00:00Z',
    creadoEn: '2026-10-20T00:00:00Z',
    actualizadoEn: '2026-10-20T00:00:00Z',
    ...extra,
  };
}

// PostgreSQL devuelve 23505 al violar el unique de correo.
function errorDuplicado(): never {
  throw Object.assign(new Error('duplicate key value violates unique constraint'), { code: '23505' });
}

export function reposEnMemoria(
  inicial: Solicitud[] = [],
): Repositorios & {
  datos: Solicitud[];
  candidatosDatos: Candidato[];
  evaluacionesDatos: Evaluacion[];
  postulacionesDatos: Postulacion[];
} {
  const datos = [...inicial];
  const candidatosDatos = [CANDIDATO];
  const evaluacionesDatos: Evaluacion[] = [];
  const postulacionesDatos: Postulacion[] = [];
  const usuarios = [ADMIN, ANALISTA, EVALUADORA, JEFATURA];
  let n = datos.length;
  let nCandidato = candidatosDatos.length;
  let nEvaluacion = evaluacionesDatos.length;
  let nPostulacion = postulacionesDatos.length;
  return {
    datos,
    candidatosDatos,
    evaluacionesDatos,
    postulacionesDatos,
    candidatos: {
      listar: async (f = {}) => {
        const q = f.q?.toLowerCase();
        return candidatosDatos.filter((c) => !q || c.nombre.toLowerCase().includes(q) || c.correo.toLowerCase().includes(q))
          .sort((a, b) => a.nombre.localeCompare(b.nombre) || a.id.localeCompare(b.id))
          .slice(f.offset ?? 0, (f.offset ?? 0) + (f.limit ?? 200));
      },
      obtener: async (id) => candidatosDatos.find((c) => c.id === id) ?? null,
      obtenerPorCorreo: async (correo) => candidatosDatos.find((c) => c.correo.toLowerCase() === correo.toLowerCase()) ?? null,
      async crear(d) {
        if (candidatosDatos.some((c) => c.correo.toLowerCase() === d.correo.toLowerCase())) errorDuplicado();
        nCandidato += 1;
        const c: Candidato = {
          ...d,
          id: `10000000-0000-4000-8000-${String(nCandidato).padStart(12, '0')}`,
          creadoEn: '2026-10-02T00:00:00Z',
          actualizadoEn: '2026-10-02T00:00:00Z',
        };
        candidatosDatos.push(c);
        return c;
      },
      async actualizar(id, cambios: CambiosCandidato) {
        const i = candidatosDatos.findIndex((c) => c.id === id);
        if (i < 0) return null;
        if (cambios.correo && candidatosDatos.some((c) => c.id !== id && c.correo.toLowerCase() === cambios.correo!.toLowerCase())) {
          errorDuplicado();
        }
        candidatosDatos[i] = { ...candidatosDatos[i], ...cambios, actualizadoEn: '2026-10-02T00:00:00Z' };
        return candidatosDatos[i];
      },
    },
    dashboard: {
      obtener: async () => ({
        totalCandidatos: candidatosDatos.length,
        pendientes: datos.filter((s) => s.estado === 'Pendiente').length,
        enProceso: datos.filter((s) => s.estado === 'En proceso').length,
        finalizadas: evaluacionesDatos.filter((e) => e.estado === 'Completada').length,
      }),
    },
    evaluaciones: {
      listar: async (solicitudId) => evaluacionesDatos.filter((e) => !solicitudId || e.solicitudId === solicitudId),
      obtener: async (id) => evaluacionesDatos.find((e) => e.id === id) ?? null,
      async crear(d: NuevaEvaluacion) {
        nEvaluacion += 1;
        const e = evaluacion({
          ...d,
          id: `30000000-0000-4000-8000-${String(nEvaluacion).padStart(12, '0')}`,
          fechaEvaluacion: d.fechaEvaluacion ?? '2026-10-28',
        });
        evaluacionesDatos.push(e);
        return e;
      },
      async actualizar(id, cambios: CambiosEvaluacion) {
        const i = evaluacionesDatos.findIndex((e) => e.id === id);
        if (i < 0) return null;
        evaluacionesDatos[i] = { ...evaluacionesDatos[i], ...cambios, actualizadoEn: '2026-10-28T00:00:00Z' };
        return evaluacionesDatos[i];
      },
    },
    postulaciones: {
      listar: async (estado, f = {}) => postulacionesDatos.filter((p) => !estado || p.estado === estado)
        .sort((a, b) => a.creadoEn.localeCompare(b.creadoEn) || a.id.localeCompare(b.id))
        .slice(f.offset ?? 0, (f.offset ?? 0) + (f.limit ?? 200)),
      obtener: async (id) => postulacionesDatos.find((p) => p.id === id) ?? null,
      async crear(d: NuevaPostulacion) {
        nPostulacion += 1;
        const p = postulacion({
          id: `40000000-0000-4000-8000-${String(nPostulacion).padStart(12, '0')}`,
          nombre: d.nombre,
          correo: d.correo,
          telefono: d.telefono,
          cargo: d.cargo,
          familia: d.familia,
          mensaje: d.mensaje,
          cvUrl: d.cvUrl ?? null,
        });
        postulacionesDatos.push(p);
        return p;
      },
      async actualizar(id, cambios) {
        const i = postulacionesDatos.findIndex((p) => p.id === id);
        if (i < 0) return null;
        postulacionesDatos[i] = { ...postulacionesDatos[i], ...cambios, actualizadoEn: '2026-10-28T00:00:00Z' };
        return postulacionesDatos[i];
      },
    },
    usuarios: {
      listar: async (rol) => usuarios.filter((u) => !rol || u.rol === rol),
      obtener: async (id) => usuarios.find((u) => u.id === id) ?? null,
      obtenerPorCorreo: async (correo) => usuarios.find((u) => u.correo.toLowerCase() === correo.toLowerCase()) ?? null,
    },
    solicitudes: {
      listar: async (f) => datos.filter((s) => !f.estado || s.estado === f.estado)
        .sort((a, b) => b.fechaSolicitud.localeCompare(a.fechaSolicitud) || b.creadoEn.localeCompare(a.creadoEn) || b.id.localeCompare(a.id))
        .slice(f.offset ?? 0, (f.offset ?? 0) + (f.limit ?? 200)),
      obtener: async (id) => datos.find((s) => s.id === id) ?? null,
      obtenerUltimaPorCandidato: async (candidatoId) =>
        [...datos]
          .filter((s) => s.candidatoId === candidatoId)
          .sort((a, b) => b.fechaSolicitud.localeCompare(a.fechaSolicitud) || b.creadoEn.localeCompare(a.creadoEn))[0] ?? null,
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
      async actualizar(id, cambios, actual) {
        const i = datos.findIndex((s) => s.id === id);
        if (i < 0) return null;
        if (datos[i].estado !== actual.estado || datos[i].responsableId !== actual.responsableId) return null;
        datos[i] = { ...datos[i], ...(cambios as Partial<Solicitud>) };
        return datos[i];
      },
    },
  };
}
