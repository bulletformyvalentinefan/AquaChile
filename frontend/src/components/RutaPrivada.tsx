import type { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useSesion } from '../context/SesionContext';

export function RutaPrivada({ children }: { children: ReactNode }) {
  const { usuario } = useSesion();
  const location = useLocation();

  if (!usuario) return <Navigate to="/login" replace state={{ desde: location.pathname }} />;
  return <>{children}</>;
}
