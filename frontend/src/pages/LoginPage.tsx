// Ingreso (DEV-01). En modo API pide credenciales de Supabase Auth; el rol lo
// decide el servidor. En modo demo se elige un rol ficticio y se avisa que
// nada se guarda.
import { useState } from 'react';
import { Navigate, useSearchParams } from 'react-router-dom';
import { Alert, Button, Card, Field, Input } from '../components/ui';
import { destinoTrasLogin, ROLES } from '../lib/permisos';
import { useSesion } from '../lib/useSesion';

export function LoginPage() {
  const { estado, mensaje, modo, ingresar, ingresarDemo } = useSesion();
  const [params] = useSearchParams();
  const destino = destinoTrasLogin(params.get('next'));
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState('');

  if (estado === 'autenticado') return <Navigate to={destino} replace />;

  async function enviar(e: React.FormEvent) {
    e.preventDefault();
    if (enviando) return;
    if (!email.trim() || !password) {
      setError('Ingresa tu correo y contraseña.');
      return;
    }
    setEnviando(true);
    setError('');
    try {
      await ingresar(email, password);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo iniciar sesión.');
    } finally {
      setEnviando(false);
    }
  }

  return (
    <div className="max-w-sm mx-auto py-16 px-4">
      <div className="mb-6">
        <div className="text-base font-semibold">AquaChile</div>
        <small className="text-xs text-muted">Reclutamiento y Selección · acceso interno</small>
      </div>
      <h1 className="text-2xl font-semibold mb-4">Ingresar</h1>

      {mensaje && <Alert tone="warn">{mensaje}</Alert>}
      {error && <Alert tone="err">{error}</Alert>}

      {modo === 'api' ? (
        <Card>
          <form onSubmit={enviar} className="grid gap-4" noValidate>
            <Field label="Correo" required>
              <Input type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} />
            </Field>
            <Field label="Contraseña" required>
              <Input type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
            </Field>
            <Button type="submit" disabled={enviando || estado === 'cargando'}>
              {enviando ? 'Ingresando…' : 'Ingresar'}
            </Button>
          </form>
        </Card>
      ) : (
        <Card>
          <Alert tone="info">Modo demo: datos ficticios en memoria. Nada se guarda en el servidor.</Alert>
          <p className="text-sm text-muted my-3">Elige el rol con el que quieres recorrer la demo.</p>
          <div className="grid grid-cols-2 gap-2">
            {ROLES.map((rol) => (
              <Button key={rol} variant="ghost" onClick={() => ingresarDemo(rol)}>
                {rol}
              </Button>
            ))}
          </div>
        </Card>
      )}

      <p className="text-xs text-muted mt-4">
        ¿Buscas postular? Ve al <a className="underline" href="/postular">portal de postulación</a>.
      </p>
    </div>
  );
}
