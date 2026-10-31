import { Outlet, Route, Routes } from 'react-router-dom';
import { DashboardLayout } from './components/DashboardLayout';
import { Layout } from './components/Layout';
import { RutaPrivada } from './components/RutaPrivada';
import { CandidatoFormPage } from './pages/CandidatoFormPage';
import { CandidatosPage } from './pages/CandidatosPage';
import { InicioPage } from './pages/InicioPage';
import { LandingPage } from './pages/LandingPage';
import { LoginPage } from './pages/LoginPage';
import { PostularPage } from './pages/PostularPage';
import { PostulacionesPage } from './pages/PostulacionesPage';
import { SolicitudDetallePage } from './pages/SolicitudDetallePage';
import { SolicitudesPage } from './pages/SolicitudesPage';
import { SolicitudNuevaPage } from './pages/SolicitudNuevaPage';

function Interno() {
  return (
    <RutaPrivada>
      <Layout>
        <Outlet />
      </Layout>
    </RutaPrivada>
  );
}

function PanelInterno() {
  return (
    <RutaPrivada>
      <DashboardLayout>
        <InicioPage />
      </DashboardLayout>
    </RutaPrivada>
  );
}

export function App() {
  return (
    <Routes>
      <Route path="/" element={<LandingPage />} />
      <Route path="/postular" element={<PostularPage />} />
      <Route path="/login" element={<LoginPage />} />
      <Route path="/panel" element={<PanelInterno />} />
      <Route element={<Interno />}>
        <Route path="/candidatos" element={<CandidatosPage />} />
        <Route path="/candidatos/nuevo" element={<CandidatoFormPage />} />
        <Route path="/candidatos/:id" element={<CandidatoFormPage />} />
        <Route path="/solicitudes" element={<SolicitudesPage />} />
        <Route path="/solicitudes/nueva" element={<SolicitudNuevaPage />} />
        <Route path="/solicitudes/:id" element={<SolicitudDetallePage />} />
        <Route path="/postulaciones" element={<PostulacionesPage />} />
        <Route path="*" element={<p>Página no encontrada.</p>} />
      </Route>
    </Routes>
  );
}
