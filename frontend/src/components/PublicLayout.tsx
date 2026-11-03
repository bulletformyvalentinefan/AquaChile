import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { AsistenteWidget } from './asistente/AsistenteWidget';

function Marca() {
  return (
    <Link to="/" className="inline-flex items-center" aria-label="AquaChile, ir al inicio">
      <img src="/img/aquachilemarca.png" alt="AquaChile" className="h-6 w-auto brightness-0" />
    </Link>
  );
}

export function PublicLayout({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-screen bg-bone text-ink">
      <header className="sticky top-0 z-40 bg-bone">
        <div className="mx-auto flex h-[72px] max-w-[1200px] items-center justify-between gap-6 px-5 lg:px-8">
          <Marca />
          <nav className="hidden items-center gap-7 text-[14px] text-ink/80 md:flex" aria-label="Navegación pública">
            <a href="/#empresa" className="hover:text-ink hover:underline hover:underline-offset-4">La empresa</a>
            <a href="/#areas" className="hover:text-ink hover:underline hover:underline-offset-4">Áreas</a>
            <a href="/#vacantes" className="hover:text-ink hover:underline hover:underline-offset-4">Vacantes</a>
            <a href="/#proceso" className="hover:text-ink hover:underline hover:underline-offset-4">Proceso</a>
          </nav>
          <div className="flex items-center gap-4">
            <Link to="/login" className="hidden text-[13px] text-bark hover:text-ink sm:block">
              Acceso interno
            </Link>
            <Link
              to="/postular"
              className="inline-flex h-9 items-center rounded-full border border-ink px-5 text-[13px] font-medium text-ink transition hover:bg-ink hover:text-bone"
            >
              Probar demo
            </Link>
          </div>
        </div>
      </header>
      <aside aria-label="Aviso de proyecto académico" className="border-y border-pebble bg-linen px-5 py-3 text-[13px] leading-relaxed text-ink lg:px-8">
        <p className="mx-auto max-w-[1136px]">
          <strong>Proyecto académico DSY1104 · Demo, no portal oficial de AquaChile.</strong>{' '}
          Usa solo datos ficticios; no ingreses datos personales ni un CV real. Los datos de prueba enviados se guardan en la demo.{' '}
          Para ofertas y postulaciones reales, visita el{' '}
          <a href="https://trabajos.aquachile.com" target="_blank" rel="noreferrer" className="font-medium underline underline-offset-4">portal oficial de empleos de AquaChile</a>.
        </p>
      </aside>

      <main>{children}</main>

      <footer className="bg-bone">
        <div className="mx-auto grid max-w-[1200px] gap-10 px-5 py-14 md:grid-cols-[1.5fr_1fr_1fr_1fr] lg:px-8">
          <div>
            <img src="/img/aquachilemarca.png" alt="AquaChile" className="h-6 w-auto brightness-0" />
            <p className="mt-5 max-w-xs text-[14px] leading-relaxed text-bark">
              Prototipo académico DSY1104 inspirado en AquaChile. No representa a la empresa ni recibe postulaciones laborales reales.
            </p>
          </div>
          <div className="text-[14px] text-bark">
            <p className="mb-3 text-[11px] font-medium uppercase tracking-[0.14em] text-ink">Explora</p>
            <ul className="space-y-2">
              <li><a className="hover:text-ink" href="/#empresa">La empresa</a></li>
              <li><a className="hover:text-ink" href="/#areas">Áreas</a></li>
              <li><a className="hover:text-ink" href="/#vacantes">Vacantes</a></li>
              <li><a className="hover:text-ink" href="/#proceso">Proceso</a></li>
            </ul>
          </div>
          <div className="text-[14px] text-bark">
            <p className="mb-3 text-[11px] font-medium uppercase tracking-[0.14em] text-ink">Demo y empleo real</p>
            <ul className="space-y-2">
              <li><Link className="hover:text-ink" to="/postular">Formulario demo</Link></li>
              <li><a className="hover:text-ink" href="https://trabajos.aquachile.com/search/?createNewAlert=false&q=" target="_blank" rel="noreferrer">Ofertas reales en el portal oficial</a></li>
              <li><Link className="hover:text-ink" to="/login">Acceso interno</Link></li>
            </ul>
          </div>
          <div className="text-[14px] text-bark">
            <p className="mb-3 text-[11px] font-medium uppercase tracking-[0.14em] text-ink">Sitio de referencia</p>
            <p>AquaChile, Chile</p>
            <p className="mt-2">Sitio corporativo externo</p>
            <a className="mt-4 inline-block underline underline-offset-4 hover:text-ink" href="https://es.aquachile.com/" target="_blank" rel="noreferrer">
              aquachile.com
            </a>
          </div>
        </div>
        <div className="mx-auto flex max-w-[1200px] flex-wrap items-center justify-between gap-3 px-5 pb-7 text-[12px] text-bark lg:px-8">
          <span>Proyecto académico DSY1104 · {new Date().getFullYear()}</span>
          <span>Demostración con datos ficticios</span>
        </div>
      </footer>
      <AsistenteWidget modo="publico" />
    </div>
  );
}
