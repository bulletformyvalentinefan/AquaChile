// Layout interno: sidebar (escritorio) / barra superior (móvil).
import { type ReactNode, useRef } from 'react';
import { NavLink, Link, useLocation, useNavigate } from 'react-router-dom';
import { puede, useSesion, type Accion } from '../context/SesionContext';
import { AvisosBell } from './AvisosBell';
import { SalmiAvatar } from './asistente/SalmiAvatar';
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
      { to: '/ajustes', label: 'Ajustes', icon: 'notifications', accion: 'verAjustes' },
    ],
  },
  {
    titulo: 'Administración',
    items: [
      { to: '/administracion/perfiles', label: 'Perfiles', icon: 'badge', accion: 'editarPerfiles' },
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
  const menuRef = useRef<HTMLDetailsElement>(null);
  const { usuario, cerrarSesion } = useSesion();
  const cerrarMenu = () => menuRef.current?.removeAttribute('open');
  if (!usuario) return null;
  const secciones = SECCIONES
    .map((seccion) => ({ ...seccion, items: seccion.items.filter((item) => puede(usuario.rol, item.accion)) }))
    .filter((seccion) => seccion.items.length > 0);
  // En las pantallas de alta no se repite el acceso a crear.
  const enCreacion = /(^|\/)(nueva|nuevo)$/.test(pathname);
  const enAsistente = pathname === '/asistente';

  return (
    <div className="h-[100dvh] w-full overflow-hidden bg-surface">
      <div className="dashboard-zoom flex h-full w-full overflow-hidden bg-surface text-ink">
      <a
        href="#contenido"
        className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:rounded-lg focus:bg-ink focus:px-3 focus:py-2 focus:text-[13px] focus:font-medium focus:text-paper"
      >
        Saltar al Contenido
      </a>

      <aside className="hidden md:flex w-60 bg-paper border-r border-line flex-col flex-shrink-0 sticky top-0 h-full">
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
                  {({ isActive }) => (
                    <>
                      {item.to === '/asistente'
                        ? <SalmiAvatar size={20} className={isActive ? 'invert' : ''} />
                        : <span className="material-symbols-rounded text-[20px]" aria-hidden>{item.icon}</span>}
                      {item.label}
                    </>
                  )}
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

      <div className="flex min-h-0 min-w-0 flex-1 flex-col">
        <header className="bg-paper/85 backdrop-blur-xl border-b border-line sticky top-0 z-30">
          <div className="flex items-center gap-2 px-4 py-2.5">
            <Link to="/panel" className="md:hidden inline-flex items-center" aria-label="AquaChile, ir al panel">
              <img src="/img/aquachilemarca.png" alt="AquaChile" className="h-5 w-auto brightness-0" />
            </Link>
            {puede(usuario.rol, 'crearSolicitud') && !enCreacion && (
              <Button sm onClick={() => navigate('/solicitudes/nueva')}>
                + Nueva Solicitud
              </Button>
            )}
            <div className="ml-auto">
              <AvisosBell />
            </div>
            <details ref={menuRef} className="relative md:hidden">
              <summary
                aria-label="Abrir menú principal"
                className="inline-flex h-9 cursor-pointer list-none items-center gap-1.5 rounded-[10px] border border-line bg-paper px-3 text-[12px] font-medium text-ink [&::-webkit-details-marker]:hidden"
              >
                <span className="material-symbols-rounded text-[18px]" aria-hidden>menu</span>
                Menú
              </summary>
              <nav
                aria-label="Principal móvil"
                className="absolute right-0 top-full z-50 mt-2 max-h-[75vh] w-72 overflow-y-auto rounded-xl border border-line bg-paper p-2 shadow-xl"
              >
                {secciones.map((seccion) => (
                  <div key={seccion.titulo ?? 'principal'} className="mb-1">
                    {seccion.titulo && (
                      <p className="px-3 pb-1 pt-2 text-[10px] font-semibold uppercase tracking-[0.14em] text-muted2">
                        {seccion.titulo}
                      </p>
                    )}
                    {seccion.items.map((item) => (
                      <NavLink key={item.to} to={item.to} end className={linkCls} onClick={cerrarMenu}>
                        {({ isActive }) => (
                          <>
                            {item.to === '/asistente'
                              ? <SalmiAvatar size={18} className={isActive ? 'invert' : ''} />
                              : <span className="material-symbols-rounded text-[18px]" aria-hidden>{item.icon}</span>}
                            {item.label}
                          </>
                        )}
                      </NavLink>
                    ))}
                  </div>
                ))}
                <div className="mt-2 border-t border-line p-2">
                  <div className="flex items-center gap-2.5">
                    <Avatar name={usuario.nombre} />
                    <div className="min-w-0">
                      <div className="truncate text-[13px] font-medium">{usuario.nombre}</div>
                      <div className="text-[11px] capitalize text-muted">{usuario.rol}</div>
                    </div>
                  </div>
                  <Button variant="ghost" sm className="mt-2 w-full" onClick={cerrarSesion}>Cerrar Sesión</Button>
                </div>
              </nav>
            </details>
          </div>
        </header>

        <div className={`min-h-0 flex-1 overflow-y-auto ${enAsistente ? 'flex flex-col' : ''}`}>
          <main
            id="contenido"
            className={`w-full max-w-[1440px] p-4 md:p-8 ${enAsistente ? 'flex min-h-0 flex-1 flex-col' : ''}`}
          >
            {children}
          </main>
        </div>
      </div>

      {puede(usuario.rol, 'verAsistente') && !pathname.startsWith('/asistente') && (
        <button
          type="button"
          onClick={() => navigate('/asistente')}
          title="Abrir Salmi"
          aria-label="Abrir Salmi"
          className="fixed bottom-6 right-6 z-40 hidden items-center gap-2 rounded-full bg-ink px-4 py-3 text-[13px] font-semibold text-paper shadow-lg transition animate-pop-in hover:bg-[#23211f] active:scale-[.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink md:inline-flex"
        >
          <SalmiAvatar size={20} className="invert" />
          <span className="hidden md:inline">Salmi</span>
        </button>
      )}
      </div>
    </div>
  );
}
