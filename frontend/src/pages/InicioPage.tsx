// Inicio / dashboard (RF10).
import { EnConstruccion } from '../components/EnConstruccion';
import { PageHeader } from '../components/ui';

// TODO: mostrar los indicadores del caso con el componente <Kpi> (components/ui.tsx):
//   total de candidatos, solicitudes pendientes, en proceso y finalizadas,
//   obtenidos desde api/dashboard.ts.
export function InicioPage() {
  return (
    <>
      <PageHeader title="Inicio" subtitle="Resumen del proceso de evaluación psicolaboral" />
      <EnConstruccion titulo="Dashboard" />
    </>
  );
}
