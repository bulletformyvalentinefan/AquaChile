// Layout interno: sidebar (escritorio) / barra superior (móvil).
import { type ReactNode } from 'react';
import { NavLink, Link, useLocation, useNavigate } from 'react-router-dom';
import { puede, useSesion, type Accion } from '../context/SesionContext';
import { Avatar, Button } from './ui';

interface NavItem {
  to: string;
  label: string;
  icon: string;
  accion: Accion;
}

const SECCIONES: { titulo?: string; items: NavItem[] }[] = [
  {
    items: [{ to: '/panel', label: 'Panel', icon: 'home', accion: 'verPanel' }],
  },
  {
    titulo: 'Reclutamiento',
    items: [
      { to: '/postulaciones', label: 'Postulaciones', icon: 'inbox', accion: 'revisarPostulaciones' },
      { to: '/candidatos', label: 'Candidatos', icon: 'group', accion: 'verCandidatos' },
      { to: '/talento', label: 'Banco de talentos', icon: 'diversity_3', accion: 'verCandidatos' },
      { to: '/requisiciones', label: 'Requisiciones', icon: 'work', accion: 'gestionarRequisiciones' },
    ],
  },
  {
    titulo: 'Evaluación',
    items: [
      { to: '/solicitudes', label: 'Solicitudes', icon: 'assignment', accion: 'verSolicitudes' },
      { to: '/planner', label: 'Planner', icon: 'dashboard', accion: 'verPlanner' },
    ],
  },
  {
    titulo: 'Análisis',
    items: [{ to: '/estadisticas', label: 'Estadísticas', icon: 'bar_chart', accion: 'verEstadisticas' }],
  },
  {
    titulo: 'Recursos',
    items: [
      { to: '/archivos', label: 'Archivos', icon: 'folder', accion: 'verArchivos' },
      { to: '/asistente', label: 'Asistente', icon: 'smart_toy', accion: 'verAsistente' },
    ],
  },
  {
    titulo: 'Administración',
    items: [
      { to: '/administracion/perfiles', label: 'Perfiles', icon: 'badge', accion: 'editarPerfiles' },
      { to: '/administracion/plantillas', label: 'Plantillas', icon: 'mail', accion: 'editarPlantillas' },
      { to: '/m365', label: 'Microsoft 365', icon: 'cloud', accion: 'configurarM365' },
    ],
  },
];

const linkCls = ({ isActive }: { isActive: boolean }) =>
  `flex items-center gap-2.5 rounded-lg px-3 py-2 text-[13px] font-medium whitespace-nowrap transition ${
    isActive ? 'bg-ink text-paper font-semibold' : 'text-ink hover:bg-surface'
  }`;

export function Layout({ children }: { children: ReactNode }) {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const { usuario, cerrarSesion } = useSesion();
  if (!usuario) return null;
  const secciones = SECCIONES
    .map((seccion) => ({ ...seccion, items: seccion.items.filter((item) => puede(usuario.rol, item.accion)) }))
    .filter((seccion) => seccion.items.length > 0);
  const nav = secciones.flatMap((seccion) => seccion.items);
  // En las pantallas de alta no se repite el acceso a crear.
  const enCreacion = /(^|\/)(nueva|nuevo)$/.test(pathname);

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
          <Link to="/panel" className="inline-flex items-center" aria-label="AquaChile, ir al panel">
            <img src="/img/aquachilemarca.png" alt="AquaChile" className="h-6 w-auto brightness-0" />
          </Link>
          <small className="mt-1.5 block text-[11px] font-medium text-muted">Evaluaciones Psicolaborales</small>
        </div>
        <nav aria-label="Principal" className="p-2.5 flex flex-col gap-0.5 flex-1 overflow-y-auto">
          {secciones.map((seccion) => (
            <div key={seccion.titulo ?? 'principal'} className={seccion.titulo ? 'mt-3' : undefined}>
              {seccion.titulo && (
                <p className="px-3 pb-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-muted2">
                  {seccion.titulo}
                </p>
              )}
              {seccion.items.map((item) => (
                <NavLink key={item.to} to={item.to} end className={linkCls}>
                  <span className="material-symbols-rounded text-[20px]" aria-hidden>
                    {item.icon}
                  </span>
                  {item.label}
                </NavLink>
              ))}
            </div>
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
            {puede(usuario.rol, 'crearSolicitud') && !enCreacion && (
              <Button sm onClick={() => navigate('/solicitudes/nueva')}>
                + Nueva Solicitud
              </Button>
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
      </div>

      {puede(usuario.rol, 'verAsistente') && !pathname.startsWith('/asistente') && (
        <button
          type="button"
          onClick={() => navigate('/asistente')}
          title="Abrir Salmi"
          aria-label="Abrir Salmi"
          className="fixed bottom-4 right-4 md:bottom-6 md:right-6 z-40 inline-flex items-center gap-2 rounded-full bg-ink px-4 py-3 text-[13px] font-semibold text-paper shadow-lg transition animate-pop-in hover:bg-[#23211f] active:scale-[.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
        >
          <span className="material-symbols-rounded text-[20px] animate-pulse-soft" aria-hidden>
            smart_toy
          </span>
          Salmi
        </button>
      )}
    </div>
  );
}
