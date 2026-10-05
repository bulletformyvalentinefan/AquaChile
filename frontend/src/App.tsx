// Router principal — rutas de docs/ERS.md §7.
import { BrowserRouter, Route, Routes } from 'react-router-dom';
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

function Interno({ children }: { children: React.ReactNode }) {
  return <Layout>{children}</Layout>;
}

export default function App() {
  return (
    <StoreProvider>
      <ToastProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/postular" element={<PostularPage />} />
            <Route path="/" element={<Interno><InicioPage /></Interno>} />
            <Route path="/solicitud/nueva" element={<Interno><SolicitudNuevaPage /></Interno>} />
            <Route path="/bandeja" element={<Interno><BandejaPage /></Interno>} />
            <Route path="/triaje" element={<Interno><TriajePage /></Interno>} />
            <Route path="/planner" element={<Interno><PlannerPage /></Interno>} />
            <Route path="/archivos" element={<Interno><ArchivosPage /></Interno>} />
            <Route path="/metricas" element={<Interno><MetricasPage /></Interno>} />
            <Route path="/admin" element={<Interno><AdminPage /></Interno>} />
            <Route path="*" element={<Interno><InicioPage /></Interno>} />
          </Routes>
        </BrowserRouter>
      </ToastProvider>
    </StoreProvider>
  );
}
