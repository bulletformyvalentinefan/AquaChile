// Layout interno: sidebar (escritorio) / barra superior (móvil) + buscador.
import { useState, type ReactNode } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { useSolicitudes } from '../lib/SolicitudesContext';
import { Button, Chip } from './ui';

const NAV = [
  { to: '/', label: 'Inicio', icon: 'home', end: true },
  { to: '/solicitud/nueva', label: 'Nueva solicitud', icon: 'description' },
  { to: '/bandeja', label: 'Bandeja', icon: 'assignment' },
  { to: '/planner', label: 'Planner', icon: 'dashboard' },
  { to: '/metricas', label: 'Métricas', icon: 'monitoring' },
] as const;

const linkCls = ({ isActive }: { isActive: boolean }) =>
  `flex items-center gap-2.5 rounded-full px-3 py-2 text-[13px] font-medium whitespace-nowrap ${
    isActive ? 'bg-ink text-paper font-semibold' : 'text-ink hover:bg-surface'
  }`;

export function Layout({ children }: { children: ReactNode }) {
  const navigate = useNavigate();
  const { solicitudes, modo } = useSolicitudes();
  const [q, setQ] = useState('');

  return (
    <div className="flex min-h-screen">
      <aside className="hidden md:flex w-60 bg-paper border-r border-line flex-col flex-shrink-0 sticky top-0 h-screen">
        <div className="px-4 pt-5 pb-2">
          <div className="text-base font-semibold text-ink">AquaChile</div>
          <small className="text-xs text-muted">Reclutamiento y Selección</small>
        </div>
        <nav aria-label="Principal" className="p-2.5 flex flex-col gap-0.5 flex-1">
          {NAV.map((item) => (
            <NavLink key={item.to} to={item.to} end={'end' in item} className={linkCls}>
              <span className="material-symbols-rounded text-[20px]" aria-hidden>
                {item.icon}
              </span>
              {item.label}
              {item.to === '/bandeja' && (
                <span className="ml-auto text-[11px] bg-surface text-ink border border-line rounded-full px-2">{solicitudes.length}</span>
              )}
            </NavLink>
          ))}
        </nav>
      </aside>

      <div className="flex-1 min-w-0 flex flex-col">
        <header className="bg-white/95 backdrop-blur border-b border-line sticky top-0 z-30">
          <div className="flex items-center gap-2 px-4 py-2.5">
            <span className="md:hidden font-semibold">AquaChile</span>
            <form
              role="search"
              className="flex-1 max-w-md relative mx-auto"
              onSubmit={(e) => {
                e.preventDefault();
                navigate(`/bandeja?q=${encodeURIComponent(q)}`);
              }}
            >
              <span className="material-symbols-rounded absolute left-3 top-1/2 -translate-y-1/2 text-muted text-[18px]" aria-hidden>
                search
              </span>
              <input
                aria-label="Buscar solicitudes"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Buscar candidato, cargo o CECO"
                className="w-full border border-line rounded-full h-10 pl-10 pr-3.5 text-[13px] bg-paper"
              />
            </form>
            <div className="hidden sm:block">
              <Button sm onClick={() => navigate('/solicitud/nueva')}>
                + Nueva solicitud
              </Button>
            </div>
          </div>
          <nav aria-label="Principal móvil" className="md:hidden flex gap-1 overflow-x-auto px-3 pb-2">
            {NAV.map((item) => (
              <NavLink key={item.to} to={item.to} end={'end' in item} className={linkCls}>
                {item.label}
              </NavLink>
            ))}
          </nav>
        </header>

        <main className="p-4 md:p-8 max-w-[1440px] w-full mx-auto flex-1">{children}</main>

        <footer className="px-4 md:px-8 pb-6 text-xs text-muted flex flex-wrap gap-2 items-center">
          <Chip>{modo === 'supabase' ? 'Conectado a Supabase' : 'Datos locales de ejemplo'}</Chip>
          <span>DSY1104 · Proyecto VcM AquaChile</span>
        </footer>
      </div>
    </div>
  );
}
