import { lazy, Suspense } from 'react';
import { Link, Outlet, Route, Routes } from 'react-router-dom';
import { Layout } from './components/Layout';
import { PublicLayout } from './components/PublicLayout';
import { RutaPrivada } from './components/RutaPrivada';
import { ArchivosPage } from './pages/ArchivosPage';
import { AsistentePage } from './pages/AsistentePage';
import { CandidatoFormPage } from './pages/CandidatoFormPage';
import { CandidatosPage } from './pages/CandidatosPage';
import { EmpleoDetallePage } from './pages/EmpleoDetallePage';
import { EmpleosPage } from './pages/EmpleosPage';
import { ExpedientePage } from './pages/ExpedientePage';
import { InicioPage } from './pages/InicioPage';
import { LandingPage } from './pages/LandingPage';
import { LoginPage } from './pages/LoginPage';
import { M365Page } from './pages/M365Page';
import { MiPostulacionPage } from './pages/MiPostulacionPage';
import { PerfilesPage } from './pages/PerfilesPage';
import { PlannerPage } from './pages/PlannerPage';
import { PostularPage } from './pages/PostularPage';
import { PostulacionesPage } from './pages/PostulacionesPage';
import { RequisicionDetallePage } from './pages/RequisicionDetallePage';
import { RequisicionFormPage } from './pages/RequisicionFormPage';
import { RequisicionesPage } from './pages/RequisicionesPage';
import { SolicitudDetallePage } from './pages/SolicitudDetallePage';
import { SolicitudesPage } from './pages/SolicitudesPage';
import { SolicitudNuevaPage } from './pages/SolicitudNuevaPage';

// Los gráficos pesan; se cargan solo al entrar a estadísticas.
const EstadisticasPage = lazy(() =>
  import('./pages/EstadisticasPage').then((m) => ({ default: m.EstadisticasPage })),
);

function Interno() {
  return (
    <RutaPrivada>
      <Layout>
        <Outlet />
      </Layout>
    </RutaPrivada>
  );
}

function PaginaNoEncontrada() {
  return (
    <PublicLayout>
      <section className="mx-auto max-w-[720px] px-5 py-24 lg:py-32">
        <p className="text-[11px] font-medium uppercase tracking-[0.2em] text-bark">Error 404</p>
        <h1 className="mt-5 font-display text-[clamp(2.8rem,5vw,4.6rem)] font-normal leading-[0.96] tracking-[-0.045em] text-ink">
          Página no encontrada
        </h1>
        <p className="mt-7 max-w-[34rem] text-[18px] leading-[1.5] text-bark">
          La dirección que buscas no existe o cambió de lugar.
        </p>
        <Link to="/" className="mt-9 inline-flex h-12 items-center border border-ink px-6 text-[14px] font-medium text-ink transition hover:bg-ink hover:text-bone">
          Volver al inicio
        </Link>
      </section>
    </PublicLayout>
  );
}

export function App() {
  return (
    <Routes>
      <Route path="/" element={<LandingPage />} />
      <Route path="/empleos" element={<EmpleosPage />} />
      <Route path="/empleos/:id" element={<EmpleoDetallePage />} />
      <Route path="/postular" element={<PostularPage />} />
      <Route path="/postular/:requisicionId" element={<PostularPage />} />
      <Route path="/mi-postulacion/:token" element={<MiPostulacionPage />} />
      <Route path="/login" element={<LoginPage />} />
      <Route element={<Interno />}>
        <Route path="/panel" element={<InicioPage />} />
        <Route path="/candidatos" element={<CandidatosPage />} />
        <Route path="/candidatos/nuevo" element={<CandidatoFormPage />} />
        <Route path="/candidatos/:id" element={<ExpedientePage />} />
        <Route path="/candidatos/:id/editar" element={<CandidatoFormPage />} />
        <Route path="/requisiciones" element={<RequisicionesPage />} />
        <Route path="/requisiciones/nueva" element={<RequisicionFormPage />} />
        <Route path="/requisiciones/:id" element={<RequisicionDetallePage />} />
        <Route path="/administracion/perfiles" element={<PerfilesPage />} />
        <Route path="/solicitudes" element={<SolicitudesPage />} />
        <Route path="/solicitudes/nueva" element={<SolicitudNuevaPage />} />
        <Route path="/solicitudes/:id" element={<SolicitudDetallePage />} />
        <Route path="/postulaciones" element={<PostulacionesPage />} />
        <Route path="/planner" element={<PlannerPage />} />
        <Route
          path="/estadisticas"
          element={
            <Suspense fallback={<div className="p-8 text-sm text-muted">Cargando estadísticas…</div>}>
              <EstadisticasPage />
            </Suspense>
          }
        />
        <Route path="/archivos" element={<ArchivosPage />} />
        <Route path="/archivos/:solicitudId" element={<ArchivosPage />} />
        <Route path="/m365" element={<M365Page />} />
        <Route path="/asistente" element={<AsistentePage />} />
      </Route>
      <Route path="*" element={<PaginaNoEncontrada />} />
    </Routes>
  );
}
