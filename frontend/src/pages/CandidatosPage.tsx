// Listado de candidatos (RF02, RF03).
import { EnConstruccion } from '../components/EnConstruccion';
import { PageHeader } from '../components/ui';

// TODO: tabla de candidatos (nombre, correo, teléfono, cargo, familia) con búsqueda,
// enlace para editar cada uno y botón "Registrar candidato" → /candidatos/nuevo.
// Ver SolicitudesPage.tsx como ejemplo.
export function CandidatosPage() {
  return (
    <>
      <PageHeader title="Candidatos" />
      <EnConstruccion titulo="Listado de candidatos" />
    </>
  );
}
