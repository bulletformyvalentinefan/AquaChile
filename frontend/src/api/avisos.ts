// Avisos de la campanita y preferencias de notificación del usuario.
import { pedir } from './cliente';

export interface Aviso {
  id: string;
  usuarioId: string;
  tipo: string;
  titulo: string;
  cuerpo: string;
  enlace: string | null;
  leida: boolean;
  clave: string | null;
  creadoEn: string;
}

export interface PreferenciasAviso {
  campanita: boolean;
  correo: boolean;
  correoDestino: string | null;
  correoUsuario?: string;
}

export const apiAvisos = {
  listar: () => pedir<Aviso[]>('/api/avisos'),
  resumen: () => pedir<{ noLeidos: number; total: number }>('/api/avisos/resumen'),
  marcarLeida: (id: string) => pedir<void>(`/api/avisos/${id}/leida`, { method: 'PATCH' }),
  leerTodas: () => pedir<{ actualizadas: number }>('/api/avisos/leer-todas', { method: 'POST' }),
  preferencias: () => pedir<PreferenciasAviso>('/api/avisos/preferencias'),
  guardarPreferencias: (datos: { campanita: boolean; correo: boolean; correoDestino: string | null }) =>
    pedir<PreferenciasAviso>('/api/avisos/preferencias', {
      method: 'PUT',
      body: JSON.stringify(datos),
    }),
};
