// Acceso interno para el equipo de Reclutamiento y Selección.
import { useState, type FormEvent } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { mensajeError } from '../api/cliente';
import { Alert, Button, Field, Select } from '../components/ui';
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
    <div className="grid min-h-screen bg-bone lg:grid-cols-2">
      <aside className="hidden flex-col justify-between bg-linen p-12 lg:flex">
        <Link to="/" aria-label="AquaChile, volver al sitio">
          <img src="/img/aquachilemarca.png" alt="AquaChile" className="h-6 w-auto brightness-0" />
        </Link>
        <div>
          <p className="text-[11px] font-medium uppercase tracking-[0.2em] text-bark">Reclutamiento y Selección</p>
          <p className="mt-5 max-w-[12ch] font-display text-[clamp(2.8rem,4vw,4.2rem)] font-normal leading-[0.95] tracking-[-0.045em] text-ink">
            El trabajo empieza por las personas.
          </p>
          <p className="mt-6 max-w-[26rem] text-[15px] leading-[1.6] text-bark">
            Acceso interno para revisar postulaciones, gestionar candidatos y acompañar los procesos de evaluación.
          </p>
        </div>
        <p className="text-[12px] text-bark">© {new Date().getFullYear()} AquaChile</p>
      </aside>

      <main className="flex items-center px-5 py-12 md:px-12">
        <div className="w-full max-w-md">
          <Link to="/" className="mb-8 inline-flex lg:hidden" aria-label="AquaChile, volver al sitio">
            <img src="/img/aquachilemarca.png" alt="AquaChile" className="h-6 w-auto brightness-0" />
          </Link>
          <h1 className="font-display text-[42px] font-normal tracking-[-0.04em] text-ink">Acceso interno</h1>
          <p className="mt-2 mb-7 text-[14px] leading-relaxed text-bark">
            Selecciona tu cuenta para continuar.
          </p>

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
            <Button type="submit" variant="ghost" disabled={enviando} className="w-full">
              {enviando ? 'Ingresando…' : 'Ingresar'}
            </Button>
          </form>

          <Link to="/" className="mt-6 inline-block text-[12px] text-bark underline underline-offset-4 hover:text-ink">
            Volver al sitio de AquaChile
          </Link>
        </div>
      </main>
    </div>
  );
}
