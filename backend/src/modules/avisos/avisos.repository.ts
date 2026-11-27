// Persistencia de avisos internos y preferencias por usuario.
import type { Consultar } from '../../db.js';
import type { Aviso, NuevoAviso, PreferenciasAviso } from './avisos.model.js';

export interface RepoAvisos {
  crear(datos: NuevoAviso): Promise<Aviso | null>;
  listar(usuarioId: string, limite?: number): Promise<Aviso[]>;
  resumen(usuarioId: string): Promise<{ noLeidos: number; total: number }>;
  marcarLeida(id: string, usuarioId: string): Promise<boolean>;
  marcarTodas(usuarioId: string): Promise<number>;
  preferencias(usuarioId: string): Promise<PreferenciasAviso>;
  guardarPreferencias(usuarioId: string, datos: PreferenciasAviso): Promise<PreferenciasAviso>;
}

const COLUMNAS = `
  id,
  usuario_id as "usuarioId",
  tipo,
  titulo,
  cuerpo,
  enlace,
  leida,
  clave,
  creado_en  as "creadoEn"
`;

const PREFERENCIAS_POR_DEFECTO: PreferenciasAviso = {
  campanita: true,
  correo: true,
  correoDestino: null,
};

export function crearRepoAvisos(consultar: Consultar): RepoAvisos {
  return {
    async crear(d) {
      const [fila] = await consultar<Aviso>(
        `insert into public.avisos (usuario_id, tipo, titulo, cuerpo, enlace, clave)
         values ($1, $2, $3, $4, $5, $6)
         on conflict (usuario_id, clave) where clave is not null do nothing
         returning ${COLUMNAS}`,
        [d.usuarioId, d.tipo, d.titulo, d.cuerpo ?? '', d.enlace ?? null, d.clave ?? null],
      );
      return fila ?? null;
    },

    listar(usuarioId, limite = 20) {
      return consultar<Aviso>(
        `select ${COLUMNAS} from public.avisos
          where usuario_id = $1
          order by leida, creado_en desc
          limit $2`,
        [usuarioId, limite],
      );
    },

    async resumen(usuarioId) {
      const [fila] = await consultar<{ noLeidos: number; total: number }>(
        `select count(*) filter (where not leida)::int as "noLeidos",
                count(*)::int as total
           from public.avisos
          where usuario_id = $1`,
        [usuarioId],
      );
      return fila ?? { noLeidos: 0, total: 0 };
    },

    async marcarLeida(id, usuarioId) {
      const filas = await consultar<{ id: string }>(
        `update public.avisos set leida = true
          where id = $1 and usuario_id = $2
          returning id`,
        [id, usuarioId],
      );
      return filas.length > 0;
    },

    async marcarTodas(usuarioId) {
      const filas = await consultar<{ id: string }>(
        `update public.avisos set leida = true
          where usuario_id = $1 and not leida
          returning id`,
        [usuarioId],
      );
      return filas.length;
    },

    async preferencias(usuarioId) {
      const [fila] = await consultar<PreferenciasAviso>(
        `select campanita, correo, correo_destino as "correoDestino"
           from public.preferencias_aviso
          where usuario_id = $1`,
        [usuarioId],
      );
      return fila ?? PREFERENCIAS_POR_DEFECTO;
    },

    async guardarPreferencias(usuarioId, datos) {
      const [fila] = await consultar<PreferenciasAviso>(
        `insert into public.preferencias_aviso (usuario_id, campanita, correo, correo_destino)
         values ($1, $2, $3, $4)
         on conflict (usuario_id) do update
           set campanita = excluded.campanita,
               correo = excluded.correo,
               correo_destino = excluded.correo_destino,
               actualizado_en = now()
         returning campanita, correo, correo_destino as "correoDestino"`,
        [usuarioId, datos.campanita, datos.correo, datos.correoDestino],
      );
      return fila ?? { ...datos, correoDestino: null };
    },
  };
}
