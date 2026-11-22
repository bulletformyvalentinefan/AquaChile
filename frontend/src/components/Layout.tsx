// Layout interno: sidebar (escritorio) / barra superior (móvil) + buscador.
import { useState, type ReactNode } from 'react';
import { NavLink, Link, useNavigate } from 'react-router-dom';
import { puede, useSesion, type Accion } from '../context/SesionContext';
import { Avatar, Button, Chip } from './ui';

const NAV: { to: string; label: string; icon: string; accion: Accion }[] = [
  { to: '/panel', label: 'Panel', icon: 'home', accion: 'verPanel' },
  { to: '/postulaciones', label: 'Postulaciones', icon: 'inbox', accion: 'revisarPostulaciones' },
  { to: '/candidatos', label: 'Candidatos', icon: 'group', accion: 'verCandidatos' },
  { to: '/requisiciones', label: 'Requisiciones', icon: 'work', accion: 'gestionarRequisiciones' },
  { to: '/solicitudes', label: 'Solicitudes', icon: 'assignment', accion: 'verSolicitudes' },
  { to: '/planner', label: 'Planner', icon: 'dashboard', accion: 'verPlanner' },
  { to: '/estadisticas', label: 'Estadísticas', icon: 'bar_chart', accion: 'verEstadisticas' },
  { to: '/archivos', label: 'Archivos', icon: 'folder', accion: 'verArchivos' },
  { to: '/administracion/perfiles', label: 'Perfiles', icon: 'badge', accion: 'editarPerfiles' },
  { to: '/m365', label: 'M365', icon: 'cloud', accion: 'configurarM365' },
  { to: '/asistente', label: 'Asistente', icon: 'smart_toy', accion: 'verAsistente' },
  { to: '/solicitudes/nueva', label: 'Nueva Solicitud', icon: 'note_add', accion: 'crearSolicitud' },
];

const linkCls = ({ isActive }: { isActive: boolean }) =>
  `flex items-center gap-2.5 rounded-lg px-3 py-2 text-[13px] font-medium whitespace-nowrap transition ${
    isActive ? 'bg-ink text-paper font-semibold' : 'text-ink hover:bg-surface'
  }`;

export function Layout({ children }: { children: ReactNode }) {
  const navigate = useNavigate();
  const { usuario, cerrarSesion } = useSesion();
  const [q, setQ] = useState('');
  if (!usuario) return null;
  const nav = NAV.filter((item) => puede(usuario.rol, item.accion));
  const puedeBuscar = puede(usuario.rol, 'verSolicitudes');

  return (
    <div className="flex min-h-screen bg-surface text-ink">
      <a
        href="#contenido"
        className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:rounded-lg focus:bg-ink focus:px-3 focus:py-2 focus:text-[13px] focus:font-medium focus:text-paper"
      >
        Saltar al Contenido
      </a>

      <aside className="hidden md:flex w-60 bg-paper border-r border-line flex-col flex-shrink-0 sticky top-0 h-screen">
        <div className="px-4 pt-5 pb-3 border-b border-line">
          <Link to="/" className="inline-flex items-center" aria-label="AquaChile, ir al inicio">
            <img src="/img/aquachilemarca.png" alt="AquaChile" className="h-6 w-auto brightness-0" />
          </Link>
          <small className="mt-1.5 block text-[11px] font-medium text-muted">Evaluaciones Psicolaborales</small>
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
          <Button variant="ghost" sm className="mt-2.5 w-full" onClick={cerrarSesion}>
            Cerrar Sesión
          </Button>
        </div>
      </aside>

      <div className="flex-1 min-w-0 flex flex-col">
        <header className="bg-paper/85 backdrop-blur-xl border-b border-line sticky top-0 z-30">
          <div className="flex items-center gap-2 px-4 py-2.5">
            <Link to="/panel" className="md:hidden font-semibold" aria-label="AquaChile, ir al panel">
              AquaChile
            </Link>
            {puedeBuscar && (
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
                className="w-full border border-line rounded-lg h-10 pl-10 pr-3.5 text-[13px] bg-paper hover:border-ink focus:border-ink transition"
              />
            </form>
            )}
            {puede(usuario.rol, 'crearSolicitud') && (
              <div className="hidden sm:block">
                <Button sm onClick={() => navigate('/solicitudes/nueva')}>
                  + Nueva Solicitud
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
              Cerrar Sesión
            </button>
          </nav>
        </header>

        <main id="contenido" className="p-4 md:p-8 max-w-[1440px] w-full mx-auto flex-1">
          {children}
        </main>

        <footer className="px-4 md:px-8 pb-6 text-xs text-muted flex flex-wrap gap-3 items-center">
          <Chip>AquaChile · Reclutamiento y Selección</Chip>
          <span>© {new Date().getFullYear()} AquaChile</span>
          <Link to="/" className="underline underline-offset-4 hover:text-ink">Ver Sitio Público</Link>
        </footer>
      </div>
    </div>
  );
}
