import { Link } from 'react-router-dom';

export function NotFoundPage() {
  return <main className="max-w-xl mx-auto px-4 py-16">
    <p className="text-muted font-mono">404 · AquaChile</p>
    <h1 className="text-2xl font-semibold mt-3">Página no encontrada</h1>
    <p className="text-muted mt-2">Revisa la dirección o usa uno de estos accesos para continuar.</p>
    <nav aria-label="Opciones para continuar" className="flex gap-4 flex-wrap mt-6">
      <Link to="/" className="underline underline-offset-4">Volver al inicio</Link>
      <Link to="/postular" className="underline underline-offset-4">Ir a postular</Link>
    </nav>
  </main>;
}
