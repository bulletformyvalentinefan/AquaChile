// Guarda de rutas internas: sin sesión redirige a /login (recordando el
// destino) y sin permiso muestra "acceso denegado". Solo es la capa visual:
// la API rechaza igual cualquier petición sin token o sin permiso.
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { puedeEntrar } from '../lib/permisos';
import { StoreProvider } from '../lib/store';
import { useSesion } from '../lib/useSesion';
import { Layout } from './Layout';
import { Alert, Button, Card } from './ui';

export function RutaProtegida() {
  const { api, estado, usuario, mensaje, reintentar, salir } = useSesion();
  const location = useLocation();

  if (estado === 'cargando') {
    return <div className="min-h-screen grid place-items-center text-muted text-sm" role="status">Validando sesión…</div>;
  }

  if (estado === 'error') {
    return (
      <div className="max-w-md mx-auto py-16 px-4">
        <Alert tone="err">{mensaje}</Alert>
        <div className="flex gap-2 mt-3">
          <Button onClick={reintentar}>Reintentar</Button>
          <Button variant="ghost" onClick={() => void salir()}>Cerrar sesión</Button>
        </div>
      </div>
    );
  }

  if (estado === 'anonimo' || !usuario) {
    const destino = `${location.pathname}${location.search}`;
    return <Navigate to={`/login?next=${encodeURIComponent(destino)}`} replace />;
  }

  // El StoreProvider vive dentro de la sesión: los datos se cargan una vez
  // con el usuario resuelto y se descartan al cerrar sesión (key = usuario).
  return (
    <StoreProvider key={usuario.id} api={api} usuario={usuario}>
      <Layout>{puedeEntrar(usuario, location.pathname) ? <Outlet /> : <AccesoDenegado />}</Layout>
    </StoreProvider>
  );
}

function AccesoDenegado() {
  return (
    <Card className="max-w-lg">
      <h2 className="text-xl font-semibold">Acceso denegado</h2>
      <p className="text-muted text-sm mt-2">Tu rol no tiene permiso para ver esta sección.</p>
    </Card>
  );
}
