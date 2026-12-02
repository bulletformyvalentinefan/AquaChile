// Bloquea una ruta cuando el rol no tiene la acción; el backend vuelve a validar.
import type { ReactNode } from 'react';
import { Alert, LinkButton } from './ui';
import { puede, useSesion, type Accion } from '../context/SesionContext';

export function RutaPermitida({ accion, children }: { accion: Accion; children: ReactNode }) {
  const { usuario } = useSesion();
  if (!usuario || !puede(usuario.rol, accion)) {
    return (
      <Alert tone="err">
        No tienes permisos para ver esta sección.{' '}
        <LinkButton to="/panel">
          Volver al panel
        </LinkButton>
      </Alert>
    );
  }
  return <>{children}</>;
}
