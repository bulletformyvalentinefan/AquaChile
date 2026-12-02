// Bloquea una ruta cuando el rol no tiene la acción; el backend vuelve a validar.
import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { puede, useSesion, type Accion } from '../context/SesionContext';
import { Alert } from './ui';

export function RutaPermitida({ accion, children }: { accion: Accion; children: ReactNode }) {
  const { usuario } = useSesion();
  if (!usuario || !puede(usuario.rol, accion)) {
    return (
      <Alert tone="err">
        No tienes permisos para ver esta sección.{' '}
        <Link to="/panel" className="underline">
          Volver al panel
        </Link>
      </Alert>
    );
  }
  return <>{children}</>;
}
