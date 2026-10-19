// Layout interno: sidebar + topbar + notificaciones. Reutiliza paleta del prototipo.
import { useState } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { useStore } from '../lib/useStore';
import type { Rol } from '../lib/types';
import { Avatar, Button, Chip } from './ui';
import { useAuth } from '../lib/auth';
import { useStoreStatus } from '../lib/store';

const NAV = [
  { sep: 'Trabajo' },
  { to: '/', label: 'Inicio', icon: 'home', end: true },
  { to: '/solicitud/nueva', label: 'Nuevo Form', icon: 'description', badge: '12' },
  { to: '/bandeja', label: 'Bandeja', icon: 'assignment' },
  { to: '/triaje', label: 'Triaje', icon: 'rule' },
  { sep: 'Seguimiento' },
  { to: '/planner', label: 'Planner', icon: 'dashboard' },
  { to: '/archivos', label: 'Archivos', icon: 'folder' },
  { to: '/metricas', label: 'Métricas', icon: 'monitoring' },
  { sep: 'Sistema' },
  { to: '/admin', label: 'Admin', icon: 'settings' },
] as const;

const ROLES: Rol[] = ['admin', 'analista', 'evaluador', 'jefatura'];

export function Layout({ children }: { children: React.ReactNode }) {
  const navigate = useNavigate();
  const { state, dispatch } = useStore();
  const auth = useAuth();
  const { loading, retry } = useStoreStatus();
  const puedeTriar = auth.demo || auth.perfil?.permisos.includes('postulacion:aceptar') || auth.perfil?.permisos.includes('postulacion:rechazar');
  const puedeCrear = auth.demo || auth.perfil?.permisos.includes('solicitud:crear');
  const puedeVerMetricas = auth.demo || auth.perfil?.permisos.includes('metricas:ver');
  const [q, setQ] = useState('');
  const [notifOpen, setNotifOpen] = useState(false);

  const total = state.solicitudes.length;
  const notifs = auth.demo ? state.notifs.filter((n) => n.para === 'todos' || n.para === state.rol) : [];
  const unread = notifs.filter((n) => !n.read).length;

  return (
    <div className="flex min-h-screen">
      <aside className="hidden md:flex w-64 bg-paper border-r border-line flex-col flex-shrink-0 sticky top-0 h-screen">
        <div className="px-4 pt-4 pb-1.5">
          <div className="text-base font-semibold text-ink">AquaChile</div>
          <small className="text-xs text-muted">Reclutamiento y Selección</small>
        </div>
        <nav className="p-2.5 flex flex-col gap-0.5 flex-1 overflow-y-auto">
          {NAV.filter((item) => !('to' in item) ||
            (item.to !== '/triaje' || puedeTriar) &&
            (item.to !== '/solicitud/nueva' || puedeCrear) &&
            (item.to !== '/metricas' || puedeVerMetricas) &&
            (item.to !== '/admin' || auth.demo || auth.perfil?.permisos.includes('usuarios:gestionar'))).map((item, i) =>
            'sep' in item ? (
              <div key={i} className="text-[10px] tracking-[.12em] text-muted font-semibold px-3 pt-3 pb-1">
                {item.sep}
              </div>
            ) : (
              <NavLink
                key={item.to}
                to={item.to}
                end={'end' in item ? item.end : false}
                className={({ isActive }) =>
                  `flex items-center gap-2.5 rounded-full px-3 py-2 text-[13px] font-medium ${
                    isActive ? 'bg-ink text-paper font-semibold' : 'text-ink hover:bg-surface'
                  }`
                }
              >
                <span className="material-symbols-rounded text-[20px]">{item.icon}</span>
                {item.label}
                {(auth.demo && 'badge' in item && item.badge) && (
                  <span className="ml-auto text-[11px] bg-surface border border-line rounded-full px-2">{item.badge}</span>
                )}
                {item.to === '/bandeja' && <span className="ml-auto text-[11px] bg-surface border border-line rounded-full px-2">{total}</span>}
              </NavLink>
            ),
          )}
        </nav>
        {auth.demo && <div className="p-3 border-t border-line">
          <label className="text-[10px] tracking-wide text-muted font-semibold">ROL ACTIVO (demo)</label>
          <select
            value={state.rol}
            onChange={(e) => dispatch({ type: 'SET_ROL', rol: e.target.value as Rol })}
            className="mt-1 w-full border border-line rounded-md h-9 px-2 text-[13px] bg-paper"
          >
            {ROLES.map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </select>
        </div>}
      </aside>

      <div className="flex-1 min-w-0 flex flex-col">
        <div className="bg-white/95 backdrop-blur border-b border-line flex items-center gap-2 px-4 py-2.5 sticky top-0 z-30">
          <div className="flex-1 max-w-md relative mx-auto">
            <span className="material-symbols-rounded absolute left-3 top-1/2 -translate-y-1/2 text-muted text-[18px]">search</span>
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && navigate(`/bandeja?q=${encodeURIComponent(q)}`)}
              placeholder="Buscar (Enter)"
              className="w-full border border-line rounded-full h-10 pl-10 pr-3.5 text-[13px] bg-paper"
            />
          </div>
          <div className="relative">
            <button aria-label="Notificaciones" onClick={() => setNotifOpen((v) => !v)} className="relative rounded-full w-10 h-10 grid place-items-center hover:bg-surface">
              <span className="material-symbols-rounded">notifications</span>
              {unread > 0 && (
                <span className="absolute top-0.5 right-0.5 bg-ink text-paper text-[10px] font-semibold rounded-full px-1.5 leading-4">{unread}</span>
              )}
            </button>
            {notifOpen && (
              <div className="absolute right-0 top-12 w-80 max-w-[90vw] bg-paper border border-line rounded-xl shadow-2xl z-50 max-h-[60vh] overflow-y-auto">
                <div className="px-3.5 py-2.5 border-b border-line font-semibold text-sm">Notificaciones ({state.rol})</div>
                {!auth.demo && <div className="p-4 text-muted text-sm">Notificaciones pendientes de integracion en modo real.</div>}
                {auth.demo && notifs.length === 0 && <div className="p-4 text-muted text-sm">Sin notificaciones.</div>}
                {notifs.slice(0, 15).map((n) => (
                  <button
                    key={n.id}
                    onClick={() => dispatch({ type: 'READ_NOTIF', id: n.id })}
                    className={`block w-full text-left px-3.5 py-3 border-b border-line text-[13px] hover:bg-surface ${n.read ? '' : 'border-l-4 border-l-ink'}`}
                  >
                    <b>{n.t}</b> — {n.texto}
                  </button>
                ))}
              </div>
            )}
          </div>
          <Avatar name={auth.demo ? 'Admin Demo' : auth.perfil?.nombre || 'Usuario'} />
          {!auth.demo && <Button variant="ghost" sm onClick={() => void auth.logout()}>Cerrar sesion</Button>}
        </div>

        <div className="bg-paper border-b border-line px-5 py-2.5 flex items-center gap-2.5 sticky top-[57px] z-20">
          <span className="text-[13px] text-muted">
            Selección · <b className="text-ink font-semibold">AquaChile</b>
          </span>
          <div className="flex-1" />
          <Button variant="ghost" sm>Compartir</Button>
          {puedeCrear && <Button sm onClick={() => navigate('/solicitud/nueva')}>+ Nueva solicitud</Button>}
        </div>

        <main className="p-4 md:p-8 max-w-[1440px] w-full mx-auto">
          {loading && <p role="status">Cargando datos...</p>}
          {state.error && <div role="alert" className="border rounded p-4 mb-4">{state.error}<Button sm onClick={retry}>Reintentar</Button></div>}
          {children}
        </main>

        <footer className="px-8 pb-6 text-xs text-muted flex flex-wrap gap-2 items-center">
          <Chip>{auth.demo ? 'MVP frontend · datos simulados' : 'Datos API'}</Chip>
          <span>ERS v2 · DSY1104 Parcial 2</span>
        </footer>
      </div>
    </div>
  );
}
