// Estados de carga, error y reintento visibles (REQ-FE-02). Mientras carga
// o si falla, la pantalla no muestra datos que aparenten estar al día.
import type { ReactNode } from 'react';
import { useStore } from '../lib/useStore';
import { Alert, Button, Card } from './ui';

export function EstadoCarga({ children }: { children: ReactNode }) {
  const { state, recargar } = useStore();
  if (state.carga === 'cargando') {
    return (
      <Card>
        <p className="text-muted text-sm" role="status">Cargando datos…</p>
      </Card>
    );
  }
  if (state.carga === 'error') {
    return (
      <div>
        <Alert tone="err">{state.error}</Alert>
        <Button className="mt-3" onClick={() => void recargar()}>Reintentar</Button>
      </div>
    );
  }
  return <>{children}</>;
}
