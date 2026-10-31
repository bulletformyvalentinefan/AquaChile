import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';

function Marca() {
  return (
    <Link to="/" className="inline-flex items-baseline gap-1.5" aria-label="AquaChile, ir al inicio">
      <span className="font-display text-[26px] font-semibold leading-none tracking-tight text-ocean">AquaChile</span>
      <span className="h-1.5 w-1.5 rounded-full bg-aqua" aria-hidden />
    </Link>
  );
}

export function PublicLayout({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-screen bg-sand text-ink">
      <header className="sticky top-0 z-40 border-b border-ocean/10 bg-ice/95 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-[1280px] items-center justify-between gap-6 px-5 lg:px-8">
          <Marca />
          <nav className="hidden items-center gap-7 text-[13px] font-medium text-ocean/80 md:flex" aria-label="Navegación pública">
            <Link to="/#nosotros" className="hover:text-ocean">Quiénes somos</Link>
            <Link to="/#pilares" className="hover:text-ocean">Producción responsable</Link>
            <Link to="/#vacantes" className="hover:text-ocean">Vacantes</Link>
            <Link to="/#proceso" className="hover:text-ocean">Cómo postular</Link>
          </nav>
          <div className="flex items-center gap-4">
            <Link to="/login" className="hidden text-[13px] font-medium text-ocean/70 hover:text-ocean sm:block">
              Acceso interno
            </Link>
            <Link
              to="/postular"
              className="inline-flex h-10 items-center rounded-full bg-ocean px-5 text-[13px] font-semibold text-white transition hover:bg-deep"
            >
              Postular
            </Link>
          </div>
        </div>
      </header>

      <main>{children}</main>

      <footer className="bg-deep text-ice">
        <div className="mx-auto grid max-w-[1280px] gap-10 px-5 py-12 md:grid-cols-[1.4fr_1fr_1fr] lg:px-8">
          <div>
            <div className="font-display text-3xl font-semibold tracking-tight">AquaChile</div>
            <p className="mt-3 max-w-sm text-sm leading-relaxed text-ice/70">
              Cultivamos salmón en el sur de Chile, con una producción responsable y cercana a las comunidades donde trabajamos.
            </p>
          </div>
          <div className="text-sm text-ice/70">
            <p className="mb-3 text-xs font-semibold uppercase tracking-[0.18em] text-aqua">Explora</p>
            <ul className="space-y-2">
              <li><Link className="hover:text-white" to="/#nosotros">Quiénes somos</Link></li>
              <li><Link className="hover:text-white" to="/#vacantes">Vacantes</Link></li>
              <li><Link className="hover:text-white" to="/postular">Postular</Link></li>
            </ul>
          </div>
          <div className="text-sm text-ice/70">
            <p className="mb-3 text-xs font-semibold uppercase tracking-[0.18em] text-aqua">Contacto</p>
            <p>Puerto Montt, Chile</p>
            <p className="mt-2">Reclutamiento y Selección</p>
            <Link to="/login" className="mt-4 inline-block underline underline-offset-4 hover:text-white">
              Acceso equipo
            </Link>
          </div>
        </div>
        <div className="border-t border-white/10 px-5 py-5 text-center text-xs text-ice/50 lg:px-8">
          © {new Date().getFullYear()} AquaChile. Todos los derechos reservados.
        </div>
      </footer>
    </div>
  );
}
