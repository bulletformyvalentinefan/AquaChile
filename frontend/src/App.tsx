import { lazy, Suspense } from 'react';
import { Link, Outlet, Route, Routes } from 'react-router-dom';
import { Layout } from './components/Layout';
import { PublicLayout } from './components/PublicLayout';
import { RutaPermitida } from './components/RutaPermitida';
import { RutaPrivada } from './components/RutaPrivada';
import { ArchivosPage } from './pages/ArchivosPage';
import { AjustesPage } from './pages/AjustesPage';
import { BancoTalentosPage } from './pages/BancoTalentosPage';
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
import { PlantillasPage } from './pages/PlantillasPage';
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
        <Route path="/panel" element={<RutaPermitida accion="verPanel"><InicioPage /></RutaPermitida>} />
        <Route path="/candidatos" element={<RutaPermitida accion="verCandidatos"><CandidatosPage /></RutaPermitida>} />
        <Route path="/talento" element={<RutaPermitida accion="verCandidatos"><BancoTalentosPage /></RutaPermitida>} />
        <Route path="/candidatos/nuevo" element={<RutaPermitida accion="crearCandidato"><CandidatoFormPage /></RutaPermitida>} />
        <Route path="/candidatos/:id" element={<RutaPermitida accion="verCandidatos"><ExpedientePage /></RutaPermitida>} />
        <Route path="/candidatos/:id/editar" element={<RutaPermitida accion="editarCandidato"><CandidatoFormPage /></RutaPermitida>} />
        <Route path="/requisiciones" element={<RutaPermitida accion="gestionarRequisiciones"><RequisicionesPage /></RutaPermitida>} />
        <Route path="/requisiciones/nueva" element={<RutaPermitida accion="gestionarRequisiciones"><RequisicionFormPage /></RutaPermitida>} />
        <Route path="/requisiciones/:id" element={<RutaPermitida accion="gestionarRequisiciones"><RequisicionDetallePage /></RutaPermitida>} />
        <Route path="/administracion/perfiles" element={<RutaPermitida accion="editarPerfiles"><PerfilesPage /></RutaPermitida>} />
        <Route path="/administracion/plantillas" element={<RutaPermitida accion="editarPlantillas"><PlantillasPage /></RutaPermitida>} />
        <Route path="/solicitudes" element={<RutaPermitida accion="verSolicitudes"><SolicitudesPage /></RutaPermitida>} />
        <Route path="/solicitudes/nueva" element={<RutaPermitida accion="crearSolicitud"><SolicitudNuevaPage /></RutaPermitida>} />
        <Route path="/solicitudes/:id" element={<RutaPermitida accion="verSolicitudes"><SolicitudDetallePage /></RutaPermitida>} />
        <Route path="/postulaciones" element={<RutaPermitida accion="revisarPostulaciones"><PostulacionesPage /></RutaPermitida>} />
        <Route path="/planner" element={<RutaPermitida accion="verPlanner"><PlannerPage /></RutaPermitida>} />
        <Route
          path="/estadisticas"
          element={
            <RutaPermitida accion="verEstadisticas">
              <Suspense fallback={<div className="p-8 text-sm text-muted">Cargando estadísticas…</div>}>
                <EstadisticasPage />
              </Suspense>
            </RutaPermitida>
          }
        />
        <Route path="/archivos" element={<RutaPermitida accion="verArchivos"><ArchivosPage /></RutaPermitida>} />
        <Route path="/archivos/:solicitudId" element={<RutaPermitida accion="verArchivos"><ArchivosPage /></RutaPermitida>} />
        <Route path="/m365" element={<RutaPermitida accion="configurarM365"><M365Page /></RutaPermitida>} />
        <Route path="/asistente" element={<RutaPermitida accion="verAsistente"><AsistentePage /></RutaPermitida>} />
        <Route path="/ajustes" element={<RutaPermitida accion="verAjustes"><AjustesPage /></RutaPermitida>} />
      </Route>
      <Route path="*" element={<PaginaNoEncontrada />} />
    </Routes>
  );
}
