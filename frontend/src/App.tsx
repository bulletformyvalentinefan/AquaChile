// Router principal — rutas de docs/ERS.md §7.
import { BrowserRouter, Outlet, Route, Routes } from 'react-router-dom';
import { AuthGuard } from './components/AuthGuard';
import { AuthProvider, useAuth } from './lib/auth';
import { configurationError, dataMode, fetchPerfil, fetchSolicitudes, fetchPostulaciones, supabase } from './lib/api';
import { Layout } from './components/Layout';
import { StoreProvider } from './lib/store';
import { ToastProvider } from './components/Toast';
import { AdminPage } from './pages/AdminPage';
import { ArchivosPage } from './pages/ArchivosPage';
import { BandejaPage } from './pages/BandejaPage';
import { InicioPage } from './pages/InicioPage';
import { MetricasPage } from './pages/MetricasPage';
import { PlannerPage } from './pages/PlannerPage';
import { PostularPage } from './pages/PostularPage';
import { SolicitudNuevaPage } from './pages/SolicitudNuevaPage';
import { TriajePage } from './pages/TriajePage';
import { NotFoundPage } from './pages/NotFoundPage';

function Interno() {
  const auth = useAuth();
  return <StoreProvider key={`${auth.perfil?.id ?? 'demo'}:${auth.revision}`} demo={auth.demo} perfil={auth.perfil} loadSolicitudes={fetchSolicitudes} loadPostulaciones={fetchPostulaciones}><Layout><Outlet /></Layout></StoreProvider>;
}

export default function App() {
  return (
      <ToastProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/postular" element={<PostularPage />} />
            <Route element={<AuthProvider client={supabase} fetchPerfil={fetchPerfil} demo={dataMode === 'fixtures'} configurationError={configurationError}><AuthGuard /></AuthProvider>}>
              <Route element={<Interno />}>
                <Route path="/" element={<InicioPage />} />
                <Route path="/solicitud/nueva" element={<AuthGuard permisos={['solicitud:crear']}><SolicitudNuevaPage /></AuthGuard>} />
                <Route path="/bandeja" element={<BandejaPage />} />
                <Route path="/triaje" element={<AuthGuard permisos={['postulacion:aceptar', 'postulacion:rechazar']}><TriajePage /></AuthGuard>} />
                <Route path="/planner" element={<PlannerPage />} />
                <Route path="/archivos" element={<ArchivosPage />} />
                <Route path="/metricas" element={<AuthGuard permisos={['metricas:ver']}><MetricasPage /></AuthGuard>} />
                <Route path="/admin" element={<AuthGuard permisos={['usuarios:gestionar']}><AdminPage /></AuthGuard>} />
              </Route>
            </Route>
            <Route path="*" element={<NotFoundPage />} />
          </Routes>
        </BrowserRouter>
      </ToastProvider>
  );
}
