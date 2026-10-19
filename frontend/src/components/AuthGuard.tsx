import { useRef, useState, type ReactNode } from 'react';
import { Outlet } from 'react-router-dom';
import { useAuth } from '../lib/auth';

export function AuthGuard({ children, permisos }: { children?: ReactNode; permisos?: string[] }) {
  const auth = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const submitting = useRef(false);
  if (auth.demo || (!auth.loading && auth.perfil)) {
    if (!auth.demo && permisos && !permisos.some((p) => auth.perfil?.permisos.includes(p))) return <p role="alert">Sin permiso para acceder a esta seccion.</p>;
    return children ?? <Outlet />;
  }
  return <main className="max-w-md mx-auto p-6 mt-12">
    <h1 className="text-2xl font-semibold">AquaChile · Acceso interno</h1>
    {auth.loading ? <p role="status">Cargando sesion...</p> : <>
      {auth.error && <div role="alert" className="my-4">{auth.error}<div><button onClick={auth.retry}>Reintentar</button><button className="ml-4" onClick={() => void auth.logout()}>Cerrar sesion</button></div></div>}
      <form className="grid gap-4 mt-6" onSubmit={async (event) => { event.preventDefault(); if (submitting.current) return; submitting.current = true; setBusy(true); try { await auth.login(email, password); } finally { submitting.current = false; setBusy(false); } }}>
        <label>Correo<input className="block border rounded p-2 w-full" type="email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} /></label>
        <label>Contrasena<input className="block border rounded p-2 w-full" type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} /></label>
        <button className="bg-ink text-paper rounded p-2" disabled={busy}>{busy ? 'Ingresando...' : 'Iniciar sesion'}</button>
      </form>
    </>}
  </main>;
}
