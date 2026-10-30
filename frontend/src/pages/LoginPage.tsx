// Ingreso simple con usuarios ficticios (RF01).
import { useState, type FormEvent } from 'react';
import { Navigate } from 'react-router-dom';
import { mensajeError } from '../api/cliente';
import { Alert, Button, Card, Field, Select } from '../components/ui';
import { useSesion } from '../context/SesionContext';

// Mismos correos que database/seed.sql. Solo datos ficticios.
const USUARIOS_DEMO = [
  { nombre: 'Admin Demo', correo: 'admin@demo.cl', rol: 'admin' },
  { nombre: 'Ana Analista', correo: 'analista@demo.cl', rol: 'analista' },
  { nombre: 'Elena Evaluadora', correo: 'evaluador@demo.cl', rol: 'evaluador' },
  { nombre: 'Julia Jefatura', correo: 'jefatura@demo.cl', rol: 'jefatura' },
] as const;

export function LoginPage() {
  const { usuario, iniciarSesion } = useSesion();
  const [correo, setCorreo] = useState<string>(USUARIOS_DEMO[0].correo);
  const [error, setError] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  if (usuario) return <Navigate to="/" replace />;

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
    <div className="min-h-screen grid place-items-center p-4 bg-surface">
      <Card className="w-full max-w-md">
        <h1 className="text-2xl font-semibold text-ink">Ingreso</h1>
        <p className="text-muted text-[13px] mt-1 mb-5">Elige un usuario de demo para entrar con su rol.</p>

        {error && <Alert tone="err">{error}</Alert>}

        <form onSubmit={onSubmit} className="flex flex-col gap-4">
          <Field label="Usuario de demo" htmlFor="correo" required>
            <Select id="correo" value={correo} onChange={(e) => setCorreo(e.target.value)}>
              {USUARIOS_DEMO.map((u) => (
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

        <p className="text-xs text-muted mt-5">Prototipo académico con datos 100% ficticios.</p>
      </Card>
    </div>
  );
}
