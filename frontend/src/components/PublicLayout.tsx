import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { AsistenteWidget } from './asistente/AsistenteWidget';
import { AnchorButton } from './ui';

function Marca() {
  return (
    <Link to="/" className="inline-flex items-center" aria-label="AquaChile, ir al inicio">
      <img src="/img/aquachile-blanco.png" alt="AquaChile" className="h-7 w-auto" />
    </Link>
  );
}

export function PublicLayout({ children }: { children: ReactNode }) {
  return (
    <div className="tema-publico min-h-screen bg-white text-brand-blue">
      <header className="sticky top-0 z-40 bg-brand-blue">
        <div className="mx-auto flex h-[76px] max-w-[1200px] items-center justify-between gap-6 px-5 lg:px-8">
          <Marca />
          <nav className="hidden items-center gap-7 text-[14px] text-white/85 md:flex" aria-label="Navegación pública">
            <a href="/#empresa" className="transition hover:text-brand">La empresa</a>
            <a href="/#areas" className="transition hover:text-brand">Áreas</a>
            <a href="/#vacantes" className="transition hover:text-brand">Vacantes</a>
            <a href="/#proceso" className="transition hover:text-brand">Proceso</a>
          </nav>
          <div className="flex items-center gap-4">
            <Link to="/login" className="hidden text-[13px] text-white/75 transition hover:text-white sm:block">
              Acceso interno
            </Link>
            <Link
              to="/postular"
              className="inline-flex h-10 items-center rounded-full bg-brand-cta px-5 text-[13px] font-bold text-white transition hover:bg-brand-hover"
            >
              Postular
            </Link>
          </div>
        </div>
      </header>

      <main>{children}</main>

      <footer className="bg-brand-blue text-white">
        <div className="mx-auto grid max-w-[1200px] gap-10 px-5 py-14 md:grid-cols-[1.5fr_1fr_1fr_1fr] lg:px-8">
          <div>
            <img src="/img/aquachile-blanco.png" alt="AquaChile" className="h-7 w-auto" />
            <p className="mt-5 max-w-xs text-[14px] leading-relaxed text-white/70">
              Una empresa nacida en el sur de Chile. Personas que cuidan el territorio, el trabajo bien hecho y lo que hacemos.
            </p>
          </div>
          <div className="text-[14px] text-white/75">
            <p className="mb-3 text-[11px] font-bold uppercase tracking-[0.14em] text-white">Explora</p>
            <ul className="space-y-2">
              <li><a className="transition hover:text-brand" href="/#empresa">La empresa</a></li>
              <li><a className="transition hover:text-brand" href="/#areas">Áreas</a></li>
              <li><a className="transition hover:text-brand" href="/#vacantes">Vacantes</a></li>
              <li><a className="transition hover:text-brand" href="/#proceso">Proceso</a></li>
            </ul>
          </div>
          <div className="text-[14px] text-white/75">
            <p className="mb-3 text-[11px] font-bold uppercase tracking-[0.14em] text-white">Postula</p>
            <ul className="space-y-2">
              <li><Link className="transition hover:text-brand" to="/postular">Formulario</Link></li>
              <li><a className="transition hover:text-brand" href="https://trabajos.aquachile.com/search/?createNewAlert=false&q=" target="_blank" rel="noreferrer">Todas las ofertas</a></li>
              <li><Link className="transition hover:text-brand" to="/login">Acceso interno</Link></li>
            </ul>
          </div>
          <div className="text-[14px] text-white/75">
            <p className="mb-3 text-[11px] font-bold uppercase tracking-[0.14em] text-white">Contacto</p>
            <p>Puerto Montt, Chile</p>
            <p className="mt-2">Reclutamiento y Selección</p>
            <AnchorButton
              look="public"
              href="https://es.aquachile.com/"
              target="_blank"
              rel="noreferrer"
              className="mt-4 !border-white/40 !text-white hover:!bg-white/10"
            >
              aquachile.com
            </AnchorButton>
          </div>
        </div>
        <div className="mx-auto flex max-w-[1200px] flex-wrap items-center justify-between gap-3 border-t border-white/15 px-5 py-5 text-[12px] text-white/60 lg:px-8">
          <span>© {new Date().getFullYear()} AquaChile. Todos los derechos reservados.</span>
          <span>Portal de empleo</span>
        </div>
      </footer>
      <AsistenteWidget modo="publico" />
    </div>
  );
}
