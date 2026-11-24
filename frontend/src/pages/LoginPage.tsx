// Acceso interno para el equipo de Reclutamiento y Selección.
import { useState, type FormEvent } from 'react';
import { Link, Navigate, useLocation } from 'react-router-dom';
import { mensajeError } from '../api/cliente';
import { Alert, Button, Card, Field, Select } from '../components/ui';
import { useSesion } from '../context/SesionContext';

const USUARIOS = [
  { nombre: 'Administrador', correo: 'admin@demo.cl', rol: 'admin' },
  { nombre: 'Ana Morales', correo: 'analista@demo.cl', rol: 'analista' },
  { nombre: 'Elena Rojas', correo: 'evaluador@demo.cl', rol: 'evaluador' },
  { nombre: 'Ernesto Salinas', correo: 'evaluador2@demo.cl', rol: 'evaluador' },
  { nombre: 'Camila Fuentes', correo: 'evaluador3@demo.cl', rol: 'evaluador' },
  { nombre: 'Rodrigo Paredes', correo: 'evaluador4@demo.cl', rol: 'evaluador' },
  { nombre: 'Valentina Soto', correo: 'evaluador5@demo.cl', rol: 'evaluador' },
  { nombre: 'Julia Herrera', correo: 'jefatura@demo.cl', rol: 'jefatura' },
] as const;

// Pantalla de acceso: el usuario elige una cuenta y el contexto guarda la sesión.
export function LoginPage() {
  const { usuario, iniciarSesion } = useSesion();
  const location = useLocation();
  const desde = (location.state as { desde?: string } | null)?.desde;
  const destino = desde?.startsWith('/') ? desde : undefined;
  const [correo, setCorreo] = useState<string>(USUARIOS[0].correo);
  const [error, setError] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  if (usuario) return <Navigate to={destino ?? '/panel'} replace />;

  // Inicia sesión con la cuenta elegida y muestra el error si falla.
  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setEnviando(true);
    try {
      await iniciarSesion(correo, destino);
    } catch (err) {
      setError(mensajeError(err));
      setEnviando(false);
    }
  }

  return (
    <div className="min-h-screen grid place-items-center p-4 bg-surface">
      <div className="w-full max-w-md">
        <Link to="/" className="mb-6 inline-flex items-center" aria-label="AquaChile, volver al sitio">
          <img src="/img/aquachilemarca.png" alt="AquaChile" className="h-6 w-auto brightness-0" />
        </Link>
        <Card className="w-full">
          <p className="text-[11px] font-medium text-muted">Reclutamiento y Selección</p>
          <h1 className="titulo mt-2 text-3xl font-semibold leading-tight tracking-[-0.03em] text-ink">Acceso Interno</h1>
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
