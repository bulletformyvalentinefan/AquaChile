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
    <div className="tema-publico min-h-screen bg-brand-blue">
      <div className="grid min-h-screen lg:grid-cols-[1.05fr_0.95fr]">
        <section className="relative hidden overflow-hidden lg:block">
          <img
            src="/img/aquachile-hero.jpg"
            alt="Lago y montañas del sur de Chile"
            width={1440}
            height={750}
            className="absolute inset-0 h-full w-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-br from-[#172630]/95 via-[#243946]/85 to-[#425563]/50" />
          <div className="relative flex h-full flex-col justify-between p-10 xl:p-14">
            <Link to="/" aria-label="AquaChile, volver al sitio">
              <img src="/img/aquachile-blanco.png" alt="AquaChile" className="h-8 w-auto" />
            </Link>
            <div>
              <p className="text-[12px] font-bold uppercase tracking-[0.22em] text-brand">Reclutamiento y Selección</p>
              <h2 className="mt-4 max-w-[13ch] font-display text-[clamp(2.6rem,4vw,4.2rem)] font-bold leading-[0.96] tracking-[-0.03em] text-white">
                Trabaja donde nace el sur.
              </h2>
              <p className="mt-5 max-w-[30rem] text-[15px] leading-[1.6] text-white/75">
                Consola interna de evaluaciones psicolaborales. Gestiona postulaciones, entrevistas y el proceso completo.
              </p>
            </div>
            <a
              href="https://es.aquachile.com/"
              target="_blank"
              rel="noreferrer"
              className="text-[13px] font-bold text-white/70 transition hover:text-brand"
            >
              aquachile.com ↗
            </a>
          </div>
        </section>

        <section className="flex min-h-screen flex-col bg-white">
          <div className="flex h-16 items-center bg-brand-blue px-5 lg:hidden">
            <Link to="/" aria-label="AquaChile, volver al sitio">
              <img src="/img/aquachile-blanco.png" alt="AquaChile" className="h-6 w-auto" />
            </Link>
          </div>
          <div className="flex flex-1 items-center justify-center px-5 py-10 sm:px-8">
            <div className="w-full max-w-md">
              <Card className="w-full border-[#dde3e8] shadow-[0_20px_60px_rgba(66,85,99,0.12)]">
                <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-brand">Reclutamiento y Selección</p>
                <h1 className="mt-2 font-display text-[32px] font-bold leading-tight tracking-[-0.02em] text-brand-blue">Acceso Interno</h1>
                <p className="mt-1 mb-5 text-[13px] text-brand-blue2">Selecciona tu cuenta para continuar.</p>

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
                  <Button
                    type="submit"
                    disabled={enviando}
                    className="!bg-brand-cta !text-white hover:!bg-brand-hover"
                  >
                    {enviando ? 'Ingresando…' : 'Ingresar'}
                  </Button>
                </form>

                <div className="mt-5 border-t border-[#dde3e8] pt-4">
                  <Link to="/" className="inline-block text-xs font-bold text-brand-blue2 underline decoration-[#dde3e8] underline-offset-4 transition hover:text-brand">
                    Volver al sitio de AquaChile
                  </Link>
                </div>
              </Card>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
