import { Route, Routes } from 'react-router-dom';
import { Layout } from './components/Layout';
import { CandidatoFormPage } from './pages/CandidatoFormPage';
import { CandidatosPage } from './pages/CandidatosPage';
import { InicioPage } from './pages/InicioPage';
import { LoginPage } from './pages/LoginPage';
import { SolicitudDetallePage } from './pages/SolicitudDetallePage';
import { SolicitudesPage } from './pages/SolicitudesPage';
import { SolicitudNuevaPage } from './pages/SolicitudNuevaPage';

export function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route
        path="*"
        element={
          <Layout>
            <Routes>
              <Route path="/" element={<InicioPage />} />
              <Route path="/candidatos" element={<CandidatosPage />} />
              <Route path="/candidatos/nuevo" element={<CandidatoFormPage />} />
              <Route path="/candidatos/:id" element={<CandidatoFormPage />} />
              <Route path="/solicitudes" element={<SolicitudesPage />} />
              <Route path="/solicitudes/nueva" element={<SolicitudNuevaPage />} />
              <Route path="/solicitudes/:id" element={<SolicitudDetallePage />} />
              <Route path="*" element={<p>Página no encontrada.</p>} />
            </Routes>
          </Layout>
        }
      />
    </Routes>
  );
}
