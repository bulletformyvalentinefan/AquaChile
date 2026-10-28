// Formulario de registro y edición de candidato (RF02, RF03).
import { useParams } from 'react-router-dom';
import { EnConstruccion } from '../components/EnConstruccion';
import { PageHeader } from '../components/ui';

// TODO: formulario con nombre, correo, teléfono, cargo al que postula y familia de cargo,
// con validaciones y mensajes de error. Sin :id registra; con :id carga y edita.
// Ver SolicitudNuevaPage.tsx como ejemplo.
export function CandidatoFormPage() {
  const { id } = useParams();
  return (
    <>
      <PageHeader title={id ? 'Editar candidato' : 'Registrar candidato'} />
      <EnConstruccion titulo="Formulario de candidato" />
    </>
  );
}
