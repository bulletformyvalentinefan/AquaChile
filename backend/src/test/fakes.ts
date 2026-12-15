// Repositorios en memoria para testear servicios y rutas sin base de datos.
import { HttpError } from '../errores.js';
import type { Repositorios } from '../app.js';
import type { CambiosCandidato, Candidato } from '../modules/candidatos/candidatos.model.js';
import type { CambiosEvaluacion, Evaluacion, NuevaEvaluacion } from '../modules/evaluaciones/evaluaciones.model.js';
import type { NuevaPostulacion, Postulacion } from '../modules/postulaciones/postulaciones.model.js';
import type { Solicitud } from '../modules/solicitudes/solicitudes.model.js';
import type { Nota } from '../modules/notas/notas.model.js';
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

export const CLAVE_DEMO = 'demo1234';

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
  const notasDatos: Nota[] = [];
  let nNota = 0;
  const intentos = new Map<string, number>();
  const bloqueados = new Set<string>();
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
      async aceptarLote(familia) {
        const pendientes = postulacionesDatos.filter((p) => p.estado === 'Pendiente' && (!familia || p.familia === familia));
        let aceptadas = 0;
        let omitidas = 0;
        for (const p of pendientes) {
          const existe = candidatosDatos.some((c) => c.correo.toLowerCase() === p.correo.toLowerCase());
          p.estado = existe ? 'Rechazada' : 'Aceptada';
          if (existe) omitidas += 1;
          else aceptadas += 1;
        }
        return { aceptadas, omitidas };
      },
      async actualizar(id, cambios) {
        const i = postulacionesDatos.findIndex((p) => p.id === id);
        if (i < 0) return null;
        postulacionesDatos[i] = { ...postulacionesDatos[i], ...cambios, actualizadoEn: '2026-10-28T00:00:00Z' };
        return postulacionesDatos[i];
      },
    },
    reportes: {
      porFamilia: async () => [
        { familia: 'Operativo', cargo: 'Operador de planta', candidatos: 1, evaluados: 0, puntajePromedio: null, nombres: ['Pedro Ficticio'] },
      ],
      async puntaje(candidatoId) {
        const solicitudes = datos.filter((s) => s.candidatoId === candidatoId).map((s) => s.id);
        const evals = evaluacionesDatos.filter((e) => e.estado === 'Completada' && solicitudes.includes(e.solicitudId));
        if (!evals.length) throw new HttpError(404, 'El candidato no tiene evaluaciones completadas');
        const valor = { Recomendado: 100, 'Recomendado con observaciones': 70, 'No recomendado': 30 } as const;
        return evals.reduce((t, e) => t + valor[e.resultado], 0) / evals.length;
      },
    },
    notas: {
      listar: async (solicitudId) => notasDatos.filter((x) => x.solicitudId === solicitudId),
      obtener: async (id) => notasDatos.find((x) => x.id === id) ?? null,
      async crear(d) {
        nNota += 1;
        const nota: Nota = { ...d, id: nNota.toString(16).padStart(24, '0'), creadoEn: '2026-10-28T00:00:00Z', actualizadoEn: '2026-10-28T00:00:00Z' };
        notasDatos.push(nota);
        return nota;
      },
      async actualizar(id, cambios) {
        const i = notasDatos.findIndex((x) => x.id === id);
        if (i < 0) return null;
        notasDatos[i] = { ...notasDatos[i], ...cambios };
        return notasDatos[i];
      },
      async eliminar(id) {
        const i = notasDatos.findIndex((x) => x.id === id);
        if (i < 0) return false;
        notasDatos.splice(i, 1);
        return true;
      },
      cerrar: async () => {},
    },
    usuarios: {
      async iniciarSesion(correo, clave) {
        const u = usuarios.find((x) => x.correo === correo.toLowerCase());
        if (!u) return { estado: 'inexistente', usuario: null, intentosRestantes: 0 };
        // Imita al trigger: al tercer intento fallido la cuenta queda bloqueada.
        if (bloqueados.has(u.id)) return { estado: 'bloqueado', usuario: null, intentosRestantes: 0 };
        if (clave !== CLAVE_DEMO) {
          const n = (intentos.get(u.id) ?? 0) + 1;
          intentos.set(u.id, n);
          if (n >= 3) bloqueados.add(u.id);
          return { estado: n >= 3 ? 'bloqueado' : 'clave_incorrecta', usuario: null, intentosRestantes: Math.max(3 - n, 0) };
        }
        intentos.set(u.id, 0);
        return { estado: 'ok', usuario: u, intentosRestantes: 3 };
      },
      async desbloquear(id) {
        if (!usuarios.some((u) => u.id === id)) throw new HttpError(404, 'Usuario no encontrado');
        bloqueados.delete(id);
        intentos.set(id, 0);
      },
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
