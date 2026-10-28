import { Route, Routes } from 'react-router-dom';
import { Layout } from './components/Layout';
import { BandejaPage } from './pages/BandejaPage';
import { DetallePage } from './pages/DetallePage';
import { InicioPage } from './pages/InicioPage';
import { MetricasPage } from './pages/MetricasPage';
import { PlannerPage } from './pages/PlannerPage';
import { SolicitudNuevaPage } from './pages/SolicitudNuevaPage';

export function App() {
  return (
    <Layout>
      <Routes>
        <Route path="/" element={<InicioPage />} />
        <Route path="/solicitud/nueva" element={<SolicitudNuevaPage />} />
        <Route path="/solicitud/:id" element={<DetallePage />} />
        <Route path="/bandeja" element={<BandejaPage />} />
        <Route path="/planner" element={<PlannerPage />} />
        <Route path="/metricas" element={<MetricasPage />} />
        <Route path="*" element={<p>Página no encontrada.</p>} />
      </Routes>
    </Layout>
  );
}
