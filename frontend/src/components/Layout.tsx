// Layout interno: sidebar + topbar + notificaciones. Reutiliza paleta del prototipo.
// El menú solo muestra lo que el rol puede abrir; el rol viene de la sesión
// (GET /api/me), no de un selector del navegador.
import { useEffect, useState } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { puede, puedeEntrar } from '../lib/permisos';
import { useAcciones, useStore } from '../lib/useStore';
import { useSesion } from '../lib/useSesion';
import { Avatar, Button, Chip } from './ui';
import { useToast } from './useToast';
import { textoError } from '../lib/acciones';
import { fechaHoraLegible } from '../lib/logic';

const NAV = [
  { sep: 'Trabajo' },
  { to: '/', label: 'Inicio', icon: 'home', end: true },
  { to: '/solicitud/nueva', label: 'Nueva solicitud', icon: 'description' },
  { to: '/bandeja', label: 'Bandeja', icon: 'assignment' },
  { to: '/triaje', label: 'Triaje', icon: 'rule' },
  { sep: 'Seguimiento' },
  { to: '/planner', label: 'Planner', icon: 'dashboard' },
  { to: '/archivos', label: 'Archivos', icon: 'folder' },
  { to: '/metricas', label: 'Métricas', icon: 'monitoring' },
  { sep: 'Sistema' },
  { to: '/admin', label: 'Admin', icon: 'settings' },
] as const;

/** Cada cuánto se consultan notificaciones nuevas. */
const REFRESCO_NOTIFS_MS = 60_000;

export function Layout({ children }: { children: React.ReactNode }) {
  const navigate = useNavigate();
  const { state, usuario } = useStore();
  const acciones = useAcciones();
  const { modo, salir } = useSesion();
  const toast = useToast();
  const [q, setQ] = useState('');
  const [notifOpen, setNotifOpen] = useState(false);

  const total = state.solicitudes.length;
  const unread = state.notifs.filter((n) => !n.leida).length;
  const visibles = NAV.filter((item) => 'sep' in item || puedeEntrar(usuario, item.to));
  // Un separador sin enlaces debajo (p. ej. "Sistema" para el analista) se oculta.
  const items = visibles.filter((item, i) => !('sep' in item) || (visibles[i + 1] !== undefined && !('sep' in visibles[i + 1])));

  useEffect(() => {
    const id = window.setInterval(() => void acciones.refrescarNotificaciones().catch(() => undefined), REFRESCO_NOTIFS_MS);
    return () => window.clearInterval(id);
  }, [acciones]);

  async function leer(id: string) {
    try {
      await acciones.leerNotificacion(id);
    } catch (error) {
      toast(textoError(error));
    }
  }

  async function cerrarSesion() {
    await salir();
    navigate('/login', { replace: true });
  }

  return (
    <div className="flex min-h-screen">
      <aside className="hidden md:flex w-64 bg-paper border-r border-line flex-col flex-shrink-0 sticky top-0 h-screen">
        <div className="px-4 pt-4 pb-1.5">
          <div className="text-base font-semibold text-ink">AquaChile</div>
          <small className="text-xs text-muted">Reclutamiento y Selección</small>
        </div>
        <nav className="p-2.5 flex flex-col gap-0.5 flex-1 overflow-y-auto">
          {items.map((item, i) =>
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
                {item.to === '/bandeja' && <span className="ml-auto text-[11px] bg-surface border border-line rounded-full px-2">{total}</span>}
              </NavLink>
            ),
          )}
        </nav>
        <div className="p-3 border-t border-line text-[13px]">
          <div className="font-semibold truncate">{usuario.nombre}</div>
          <div className="text-xs text-muted truncate">{usuario.email} · {usuario.rol}</div>
          <Button variant="ghost" sm className="mt-2 w-full" onClick={() => void cerrarSesion()}>Cerrar sesión</Button>
        </div>
      </aside>

      <div className="flex-1 min-w-0 flex flex-col">
        <div className="bg-white/95 backdrop-blur border-b border-line flex items-center gap-2 px-4 py-2.5 sticky top-0 z-30">
          <div className="flex-1 max-w-md relative mx-auto">
            <span className="material-symbols-rounded absolute left-3 top-1/2 -translate-y-1/2 text-muted text-[18px]">search</span>
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && navigate(`/bandeja?q=${encodeURIComponent(q)}`)}
              placeholder="Buscar en la bandeja (Enter)"
              aria-label="Buscar en la bandeja"
              className="w-full border border-line rounded-full h-10 pl-10 pr-3.5 text-[13px] bg-paper"
            />
          </div>
          <div className="relative">
            <button
              onClick={() => setNotifOpen((v) => !v)}
              aria-label={`Notificaciones (${unread} sin leer)`}
              className="relative rounded-full w-10 h-10 grid place-items-center hover:bg-surface"
            >
              <span className="material-symbols-rounded">notifications</span>
              {unread > 0 && (
                <span className="absolute top-0.5 right-0.5 bg-ink text-paper text-[10px] font-semibold rounded-full px-1.5 leading-4">{unread}</span>
              )}
            </button>
            {notifOpen && (
              <div className="absolute right-0 top-12 w-80 max-w-[90vw] bg-paper border border-line rounded-xl shadow-2xl z-50 max-h-[60vh] overflow-y-auto">
                <div className="px-3.5 py-2.5 border-b border-line font-semibold text-sm flex items-center">
                  Notificaciones
                  {unread > 0 && (
                    <button className="ml-auto text-xs underline font-normal" onClick={() => void acciones.leerTodas().catch((e) => toast(textoError(e)))}>
                      Marcar todas
                    </button>
                  )}
                </div>
                {state.notifs.length === 0 && <div className="p-4 text-muted text-sm">Sin notificaciones.</div>}
                {state.notifs.slice(0, 15).map((n) => (
                  <button
                    key={n.id}
                    onClick={() => void leer(n.id)}
                    className={`block w-full text-left px-3.5 py-3 border-b border-line text-[13px] hover:bg-surface ${n.leida ? '' : 'border-l-4 border-l-ink'}`}
                  >
                    <b>{fechaHoraLegible(n.createdAt)}</b> — {n.texto}
                  </button>
                ))}
              </div>
            )}
          </div>
          <Avatar name={usuario.nombre} />
          <Button variant="ghost" sm className="md:hidden" onClick={() => void cerrarSesion()}>Salir</Button>
        </div>

        <div className="bg-paper border-b border-line px-5 py-2.5 flex items-center gap-2.5 sticky top-[57px] z-20">
          <span className="text-[13px] text-muted">
            Selección · <b className="text-ink font-semibold">AquaChile</b>
          </span>
          <div className="flex-1" />
          {puede(usuario, 'solicitud:crear') && <Button sm onClick={() => navigate('/solicitud/nueva')}>+ Nueva solicitud</Button>}
        </div>

        <main className="p-4 md:p-8 max-w-[1440px] w-full mx-auto">{children}</main>

        <footer className="px-8 pb-6 text-xs text-muted flex flex-wrap gap-2 items-center">
          {modo === 'demo' ? <Chip>Modo demo · datos ficticios en memoria, no se guardan</Chip> : <Chip>Datos en vivo · API AquaChile</Chip>}
        </footer>
      </div>
    </div>
  );
}
