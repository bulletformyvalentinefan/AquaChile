// Acceso interno para el equipo de Reclutamiento y Selección.
import { useState, type FormEvent } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { mensajeError } from '../api/cliente';
import { Alert, Button, Card, Field, Select } from '../components/ui';
import { useSesion } from '../context/SesionContext';

const USUARIOS = [
  { nombre: 'Administrador', correo: 'admin@demo.cl', rol: 'admin' },
  { nombre: 'Ana Analista', correo: 'analista@demo.cl', rol: 'analista' },
  { nombre: 'Elena Evaluadora', correo: 'evaluador@demo.cl', rol: 'evaluador' },
  { nombre: 'Julia Jefatura', correo: 'jefatura@demo.cl', rol: 'jefatura' },
] as const;

export function LoginPage() {
  const { usuario, iniciarSesion } = useSesion();
  const [correo, setCorreo] = useState<string>(USUARIOS[0].correo);
  const [error, setError] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  if (usuario) return <Navigate to="/panel" replace />;

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setEnviando(true);
    try {
      await iniciarSesion(correo);
    } catch (err) {
      setError(mensajeError(err));
      setEnviando(false);
    }
  }

  return (
    <div className="panel-legacy min-h-screen grid place-items-center p-4 bg-canvas">
      <div className="w-full max-w-md">
        <Link to="/" className="mb-6 inline-flex items-center" aria-label="AquaChile, volver al sitio">
          <img src="/img/aquachilemarca.png" alt="AquaChile" className="h-6 w-auto brightness-0" />
        </Link>
        <Card className="w-full">
          <p className="text-[11px] font-medium uppercase tracking-[0.18em] text-muted">Reclutamiento y Selección</p>
          <h1 className="mt-2 font-display text-3xl font-normal tracking-tight text-ink">Acceso interno</h1>
          <p className="mt-1 mb-5 text-[13px] text-muted">Selecciona tu cuenta para continuar.</p>

          {error && <Alert tone="err">{error}</Alert>}

          <form onSubmit={onSubmit} className="flex flex-col gap-4">
            <Field label="Cuenta" htmlFor="correo" required>
              <Select id="correo" value={correo} onChange={(e) => setCorreo(e.target.value)}>
                {USUARIOS.map((u) => (
                  <option key={u.correo} value={u.correo}>
                    {u.nombre} · {u.rol}
                  </option>
                ))}
              </Select>
            </Field>
            <Button type="submit" disabled={enviando}>
              {enviando ? 'Ingresando…' : 'Ingresar'}
            </Button>
          </form>

          <div className="mt-5 border-t border-line pt-4">
            <Link to="/" className="inline-block text-xs text-muted underline underline-offset-4 hover:text-ink">
              Volver al sitio de AquaChile
            </Link>
          </div>
        </Card>
      </div>
    </div>
  );
}
