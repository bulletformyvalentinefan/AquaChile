import { Link } from 'react-router-dom';
import { Card } from '../components/ui';

export function NoEncontradaPage() {
  return (
    <Card className="max-w-lg">
      <h2 className="text-xl font-semibold">Página no encontrada</h2>
      <p className="text-muted text-sm mt-2">
        La dirección no existe. <Link className="underline" to="/">Volver al inicio</Link>.
      </p>
    </Card>
  );
}
