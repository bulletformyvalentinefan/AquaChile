// Router principal — rutas de docs/ERS.md §7.
// /postular y /login son públicas; el resto exige sesión y el permiso de la
// ruta (DEV-01). La API vuelve a autorizar cada petición.
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { RutaProtegida } from './components/RutaProtegida';
import { ToastProvider } from './components/Toast';
import { api, fijarUsuarioDemo } from './lib/api';
import { crearAuthSupabase } from './lib/auth-supabase';
import { SesionProvider } from './lib/sesion';
import { AdminPage } from './pages/AdminPage';
import { ArchivosPage } from './pages/ArchivosPage';
import { BandejaPage } from './pages/BandejaPage';
import { InicioPage } from './pages/InicioPage';
import { LoginPage } from './pages/LoginPage';
import { MetricasPage } from './pages/MetricasPage';
import { NoEncontradaPage } from './pages/NoEncontradaPage';
import { PlannerPage } from './pages/PlannerPage';
import { PostularPage } from './pages/PostularPage';
import { SolicitudNuevaPage } from './pages/SolicitudNuevaPage';
import { TriajePage } from './pages/TriajePage';

const auth = api.modo === 'api' ? crearAuthSupabase() : null;

export default function App() {
  return (
    <SesionProvider api={api} auth={auth} alCambiarUsuarioDemo={fijarUsuarioDemo}>
      <ToastProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/postular" element={<PostularPage />} />
            <Route path="/login" element={<LoginPage />} />
            <Route element={<RutaProtegida />}>
              <Route path="/" element={<InicioPage />} />
              <Route path="/solicitud/nueva" element={<SolicitudNuevaPage />} />
              <Route path="/bandeja" element={<BandejaPage />} />
              <Route path="/triaje" element={<TriajePage />} />
              <Route path="/planner" element={<PlannerPage />} />
              <Route path="/archivos" element={<ArchivosPage />} />
              <Route path="/metricas" element={<MetricasPage />} />
              <Route path="/admin" element={<AdminPage />} />
              <Route path="*" element={<NoEncontradaPage />} />
            </Route>
          </Routes>
        </BrowserRouter>
      </ToastProvider>
    </SesionProvider>
  );
}
