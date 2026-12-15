// Acceso interno para el equipo de Reclutamiento y Selección.
import { useState, type FormEvent } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { mensajeError } from '../api/cliente';
import { Alert, Button, Card, Field, Input, Select } from '../components/ui';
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
  const [clave, setClave] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  if (usuario) return <Navigate to="/panel" replace />;

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setEnviando(true);
    try {
      await iniciarSesion(correo, clave);
    } catch (err) {
      setError(mensajeError(err));
      setEnviando(false);
    }
  }

  return (
    <div className="panel-legacy min-h-screen grid place-items-center p-4 bg-ocean">
      <div className="w-full max-w-md">
        <Link to="/" className="inline-flex items-baseline gap-1.5 mb-6" aria-label="AquaChile, volver al sitio">
          <span className="font-display text-3xl font-semibold tracking-tight text-white">AquaChile</span>
          <span className="h-1.5 w-1.5 rounded-full bg-aqua" aria-hidden />
        </Link>
        <Card className="w-full">
          <h1 className="text-2xl font-semibold text-ocean">Acceso interno</h1>
          <p className="text-muted text-[13px] mt-1 mb-5">Selecciona una cuenta de prueba, ingresa su clave y utiliza solo datos ficticios.</p>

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
            <Field label="Clave" htmlFor="clave" required>
              <Input id="clave" type="password" autoComplete="current-password" value={clave} onChange={(e) => setClave(e.target.value)} required />
            </Field>
            <p className="text-xs text-muted -mt-2">Clave de las cuentas de prueba: demo1234. Tres intentos fallidos bloquean la cuenta.</p>
            <Button type="submit" disabled={enviando}>
              {enviando ? 'Ingresando…' : 'Ingresar'}
            </Button>
          </form>

          <Link to="/" className="mt-5 inline-block text-xs text-muted underline underline-offset-4 hover:text-ink">
            Volver al sitio
          </Link>
        </Card>
      </div>
    </div>
  );
}
