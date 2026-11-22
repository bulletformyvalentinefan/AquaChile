// Bloquea una ruta cuando el rol no tiene la acción; el backend vuelve a validar.
import type { ReactNode } from 'react';
import { puede, useSesion, type Accion } from '../context/SesionContext';
import { Alert } from './ui';

export function RutaPermitida({ accion, children }: { accion: Accion; children: ReactNode }) {
  const { usuario } = useSesion();
  if (!usuario || !puede(usuario.rol, accion)) {
    return <Alert tone="err">No tienes permisos para ver esta sección.</Alert>;
  }
  return <>{children}</>;
}
