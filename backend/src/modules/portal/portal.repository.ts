// Acceso tokenizado del candidato a su postulación y solicitudes de derechos.
import type { Consultar } from '../../db.js';
import type { Postulacion } from '../postulaciones/postulaciones.model.js';

export interface AccesoCandidato {
  id: string;
  postulacionId: string;
  candidatoId: string | null;
  expiraEn: string;
  revocadoEn: string | null;
}

export interface Derecho {
  id: string;
  tipo: 'acceso' | 'rectificacion' | 'supresion';
  detalle: string;
  estado: 'pendiente' | 'resuelta' | 'rechazada';
  creadoEn: string;
}

export interface RepoPortal {
  crearAcceso(postulacionId: string, candidatoId: string | null, tokenHash: string, expiraEn: Date): Promise<AccesoCandidato>;
  obtenerAcceso(tokenHash: string): Promise<AccesoCandidato | null>;
  obtenerPostulacion(id: string): Promise<Postulacion | null>;
  crearDerecho(candidatoId: string | null, postulacionId: string, tipo: Derecho['tipo'], detalle: string): Promise<Derecho>;
  listarDerechos(postulacionId: string): Promise<Derecho[]>;
}

export function crearRepoPortal(consultar: Consultar): RepoPortal {
  return {
    async crearAcceso(postulacionId, candidatoId, tokenHash, expiraEn) {
      const [fila] = await consultar<AccesoCandidato>(
        `insert into public.acceso_candidato (postulacion_id, candidato_id, token_hash, expira_en)
         values ($1, $2, $3, $4)
         returning id, postulacion_id as "postulacionId", candidato_id as "candidatoId",
                   expira_en as "expiraEn", revocado_en as "revocadoEn"`,
        [postulacionId, candidatoId, tokenHash, expiraEn.toISOString()],
      );
      return fila;
    },

    async obtenerAcceso(tokenHash) {
      const [fila] = await consultar<AccesoCandidato>(
        `select id, postulacion_id as "postulacionId", candidato_id as "candidatoId",
                expira_en as "expiraEn", revocado_en as "revocadoEn"
           from public.acceso_candidato
          where token_hash = $1 and revocado_en is null and expira_en > now()`,
        [tokenHash],
      );
      return fila ?? null;
    },

    async obtenerPostulacion(id) {
      const [fila] = await consultar<Postulacion>(
        `select p.id, p.nombre, p.correo, p.telefono, p.cargo, p.familia,
                p.requisicion_id as "requisicionId", r.titulo as "requisicionTitulo",
                p.fuente, p.consentimiento_version as "consentimientoVersion",
                p.motivo_rechazo as "motivoRechazo", p.mensaje, p.cv_url as "cvUrl", p.cv_nombre as "cvNombre",
                p.estado, p.consentimiento_en as "consentimientoEn",
                p.creado_en as "creadoEn", p.actualizado_en as "actualizadoEn"
           from public.postulaciones p
           left join public.requisiciones r on r.id = p.requisicion_id
          where p.id = $1`,
        [id],
      );
      return fila ?? null;
    },

    async crearDerecho(candidatoId, postulacionId, tipo, detalle) {
      const [fila] = await consultar<Derecho>(
        `insert into public.solicitudes_derecho (candidato_id, postulacion_id, tipo, detalle)
         values ($1, $2, $3, $4)
         returning id, tipo, detalle, estado, creado_en as "creadoEn"`,
        [candidatoId, postulacionId, tipo, detalle],
      );
      return fila;
    },

    listarDerechos: (postulacionId) =>
      consultar<Derecho>(
        `select id, tipo, detalle, estado, creado_en as "creadoEn"
           from public.solicitudes_derecho where postulacion_id = $1 order by creado_en desc`,
        [postulacionId],
      ),
  };
}
