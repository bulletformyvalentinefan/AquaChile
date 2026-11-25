import type { PlantillaMensajeVista } from '../lib/types';
import { pedir } from './cliente';

export const apiPlantillas = {
  listar: () => pedir<PlantillaMensajeVista[]>('/api/plantillas'),
  guardar: (clave: string, asunto: string, cuerpo: string) =>
    pedir<PlantillaMensajeVista>(`/api/plantillas/${encodeURIComponent(clave)}`, {
      method: 'PUT',
      body: JSON.stringify({ asunto, cuerpo }),
    }),
  eliminar: (clave: string) =>
    pedir<void>(`/api/plantillas/${encodeURIComponent(clave)}`, { method: 'DELETE' }),
};
