// Persistencia de suscripciones Graph y de las notificaciones recibidas.
import type { Consultar } from '../../db.js';

export interface SuscripcionGuardada {
  id: string;
  subscriptionId: string;
  resource: string;
  clientState: string;
  expirationDateTime: string;
  estado: 'activa' | 'error';
}

export interface RepoSuscripcionesGraph {
  obtenerActiva(resource: string): Promise<SuscripcionGuardada | null>;
  guardar(datos: {
    subscriptionId: string;
    resource: string;
    clientState: string;
    expirationDateTime: string;
  }): Promise<SuscripcionGuardada>;
  actualizarExpiracion(id: string, expirationDateTime: string): Promise<void>;
  marcarError(id: string): Promise<void>;
  registrarEvento(datos: { notificationKey: string; subscriptionId: string | null; resource: string }): Promise<boolean>;
}

const CAMPOS = `id, subscription_id as "subscriptionId", resource, client_state as "clientState",
  expiration_datetime as "expirationDateTime", estado`;

export function crearRepoSuscripcionesGraph(consultar: Consultar): RepoSuscripcionesGraph {
  return {
    async obtenerActiva(resource) {
      const [fila] = await consultar<SuscripcionGuardada>(
        `select ${CAMPOS} from public.graph_subscriptions
          where resource = $1 and estado = 'activa'
          order by creado_en desc limit 1`,
        [resource],
      );
      return fila ?? null;
    },

    async guardar(datos) {
      const [fila] = await consultar<SuscripcionGuardada>(
        `insert into public.graph_subscriptions
           (subscription_id, resource, client_state, expiration_datetime, estado)
         values ($1, $2, $3, $4, 'activa')
         on conflict (subscription_id) do update set
           resource = excluded.resource,
           client_state = excluded.client_state,
           expiration_datetime = excluded.expiration_datetime,
           estado = 'activa',
           actualizado_en = now()
         returning ${CAMPOS}`,
        [datos.subscriptionId, datos.resource, datos.clientState, datos.expirationDateTime],
      );
      return fila;
    },

    async actualizarExpiracion(id, expirationDateTime) {
      await consultar(
        `update public.graph_subscriptions
            set expiration_datetime = $2, estado = 'activa', actualizado_en = now()
          where id = $1`,
        [id, expirationDateTime],
      );
    },

    async marcarError(id) {
      await consultar(
        `update public.graph_subscriptions set estado = 'error', actualizado_en = now() where id = $1`,
        [id],
      );
    },

    async registrarEvento(datos) {
      const filas = await consultar<{ id: string }>(
        `insert into public.graph_eventos (notification_key, subscription_id, resource)
         values ($1, $2, $3)
         on conflict (notification_key) do nothing
         returning id`,
        [datos.notificationKey, datos.subscriptionId, datos.resource],
      );
      return filas.length > 0;
    },
  };
}
