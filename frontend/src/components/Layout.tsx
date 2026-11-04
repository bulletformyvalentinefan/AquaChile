// Layout interno: sidebar (escritorio) / barra superior (móvil) + buscador.
import { useState, type ReactNode } from 'react';
import { NavLink, Link, useNavigate } from 'react-router-dom';
import { puede, useSesion } from '../context/SesionContext';
import { AsistenteProvider } from './asistente/AsistenteContexto';
import { AsistenteWidget } from './asistente/AsistenteWidget';
import { Avatar, Button, Chip } from './ui';

const NAV = [
  { to: '/panel', label: 'Inicio', icon: 'home', end: true },
  { to: '/postulaciones', label: 'Postulaciones', icon: 'inbox' },
  { to: '/candidatos', label: 'Candidatos', icon: 'group' },
  { to: '/solicitudes', label: 'Solicitudes', icon: 'assignment' },
  { to: '/solicitudes/nueva', label: 'Nueva solicitud', icon: 'note_add' },
] as const;

const linkCls = ({ isActive }: { isActive: boolean }) =>
  `flex items-center gap-2.5 rounded-full px-3 py-2 text-[13px] font-medium whitespace-nowrap ${
    isActive ? 'bg-ink text-paper font-semibold' : 'text-ink hover:bg-surface'
  }`;

export function Layout({ children }: { children: ReactNode }) {
  const navigate = useNavigate();
  const { usuario, cerrarSesion } = useSesion();
  const [q, setQ] = useState('');
  if (!usuario) return null;
  const nav = NAV.filter(
    (item) =>
      (item.to !== '/solicitudes/nueva' || puede(usuario.rol, 'crearSolicitud')) &&
      (item.to !== '/postulaciones' || puede(usuario.rol, 'revisarPostulaciones')),
  );

  return (
    <AsistenteProvider>
      <div className="panel-legacy flex min-h-screen bg-canvas">
        <aside className="hidden md:flex w-60 bg-paper border-r border-line flex-col flex-shrink-0 sticky top-0 h-screen">
          <div className="px-4 pt-5 pb-2">
            <div className="text-base font-semibold text-ink">AquaChile</div>
            <small className="text-xs text-muted">Evaluaciones psicolaborales</small>
          </div>
          <nav aria-label="Principal" className="p-2.5 flex flex-col gap-0.5 flex-1">
            {nav.map((item) => (
              <NavLink key={item.to} to={item.to} end className={linkCls}>
                <span className="material-symbols-rounded text-[20px]" aria-hidden>
                  {item.icon}
                </span>
                {item.label}
              </NavLink>
            ))}
          </nav>
          <div className="p-3 border-t border-line">
            <div className="flex items-center gap-2.5">
              <Avatar name={usuario.nombre} />
              <div className="min-w-0">
                <div className="text-[13px] font-medium truncate">{usuario.nombre}</div>
                <div className="text-xs text-muted capitalize">{usuario.rol}</div>
              </div>
            </div>
            <Button variant="ghost" sm className="mt-2 w-full" onClick={cerrarSesion}>
              Cerrar sesión
            </Button>
          </div>
        </aside>

        <div className="flex-1 min-w-0 flex flex-col">
          <header className="bg-paper/95 backdrop-blur border-b border-line sticky top-0 z-30">
            <div className="flex items-center gap-2 px-4 py-2.5">
              <span className="md:hidden font-semibold">AquaChile</span>
              <form
                role="search"
                className="flex-1 max-w-md relative mx-auto"
                onSubmit={(e) => {
                  e.preventDefault();
                  navigate(`/solicitudes?q=${encodeURIComponent(q)}`);
                }}
              >
                <span className="material-symbols-rounded absolute left-3 top-1/2 -translate-y-1/2 text-muted text-[18px]" aria-hidden>
                  search
                </span>
                <input
                  aria-label="Buscar solicitudes"
                  value={q}
                  onChange={(e) => setQ(e.target.value)}
                  placeholder="Buscar candidato o cargo"
                  className="w-full border border-line rounded-full h-10 pl-10 pr-3.5 text-[13px] bg-paper"
                />
              </form>
              {puede(usuario.rol, 'crearSolicitud') && (
                <div className="hidden sm:block">
                  <Button sm onClick={() => navigate('/solicitudes/nueva')}>
                    + Nueva solicitud
                  </Button>
                </div>
              )}
            </div>
            <nav aria-label="Principal móvil" className="md:hidden flex gap-1 overflow-x-auto px-3 pb-2">
              {nav.map((item) => (
                <NavLink key={item.to} to={item.to} end className={linkCls}>
                  {item.label}
                </NavLink>
              ))}
              <button type="button" onClick={cerrarSesion} className={linkCls({ isActive: false })}>
                Cerrar sesión
              </button>
            </nav>
          </header>

          <main className="p-4 md:p-8 max-w-[1440px] w-full mx-auto flex-1">
            <p className="mb-5 rounded-xl border border-line bg-paper px-4 py-3 text-[13px] text-ink">
              <strong>Demo académica DSY1104.</strong> No es un sistema oficial de AquaChile. Usa solo datos ficticios; no ingreses datos personales, CV ni evaluaciones reales. Los registros de prueba se guardan en la base de datos.
            </p>
            {children}
          </main>

          <footer className="px-4 md:px-8 pb-6 text-xs text-muted flex flex-wrap gap-3 items-center">
            <Chip>AquaChile · Reclutamiento y Selección</Chip>
            <span>© {new Date().getFullYear()} AquaChile</span>
            <Link to="/" className="underline underline-offset-4 hover:text-ink">Ver sitio público</Link>
          </footer>
        </div>
        <AsistenteWidget modo="interno" />
      </div>
    </AsistenteProvider>
  );
}
