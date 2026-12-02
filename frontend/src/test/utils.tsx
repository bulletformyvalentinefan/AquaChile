// Helpers de test: renderiza con router y sesión, y datos ficticios reutilizables.
import { render } from '@testing-library/react';
import type { ReactElement } from 'react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { SesionProvider } from '../context/SesionContext';
import type { Candidato, Evaluacion, Postulacion, Rol, Solicitud, Usuario } from '../lib/types';

export const EVALUADORA: Usuario = { id: '00000000-0000-4000-8000-000000000003', nombre: 'Elena Evaluadora', correo: 'e@demo.cl', rol: 'evaluador' };

export const CANDIDATO: Candidato = {
  id: '10000000-0000-4000-8000-000000000001',
  nombre: 'Pedro Ficticio',
  correo: 'pedro@correo.test',
  telefono: '+56 9 1111 1111',
  cargo: 'Operador de planta',
  familia: 'Operativo',
  creadoEn: '2026-10-01T00:00:00Z',
  actualizadoEn: '2026-10-01T00:00:00Z',
};

export function solicitud(extra: Partial<Solicitud> = {}): Solicitud {
  return {
    id: 's1',
    candidatoId: CANDIDATO.id,
    candidatoNombre: CANDIDATO.nombre,
    cargo: 'Operador de planta',
    familia: 'Operativo',
    fechaSolicitud: '2026-10-01',
    estado: 'Pendiente',
    etapaPlanner: 'Evaluación Recibida',
    fechaEntrevista: null,
    horaEntrevista: null,
    reunionInicioEn: null,
    reunionFinEn: null,
    confirmacion: 'pendiente',
    teamsMeetingId: null,
    joinWebUrl: null,
    calendarioTipo: null,
    calendarEventUrl: null,
    googleEventId: null,
    organizadorGoogleEventUrl: null,
    organizadorGoogleEventId: null,
    transcriptStatus: 'pendiente',
    transcriptUrl: null,
    categoria: null,
    responsableId: null,
    responsableNombre: null,
    observaciones: '',
    sharepointFolderId: null,
    sharepointFolderUrl: null,
    sharepointFolderPath: null,
    plannerTaskId: null,
    informeIaEstado: 'pendiente',
    resultadoProceso: null,
    motivoCierre: null,
    cerradaEn: null,
    cerradaPor: null,
    etapaDesde: '2026-10-01T00:00:00Z',
    syncEstado: 'PENDIENTE_SYNC',
    lastSyncAt: null,
    creadoEn: '2026-10-01T00:00:00Z',
    actualizadoEn: '2026-10-01T00:00:00Z',
    ...extra,
  };
}

export function usuarioCon(rol: Rol): Usuario {
  return { id: `u-${rol}`, nombre: `Usuario ${rol}`, correo: `${rol}@demo.cl`, rol };
}

export function evaluacion(extra: Partial<Evaluacion> = {}): Evaluacion {
  return {
    id: 'e1',
    solicitudId: 's1',
    fechaEvaluacion: '2026-10-05',
    resultado: 'Recomendado',
    observaciones: '',
    competencias: [],
    estado: 'Borrador',
    creadoEn: '2026-10-05T00:00:00Z',
    actualizadoEn: '2026-10-05T00:00:00Z',
    ...extra,
  };
}

export function postulacion(extra: Partial<Postulacion> = {}): Postulacion {
  return {
    id: 'p1',
    nombre: 'Camila Rojas',
    correo: 'camila@correo.test',
    telefono: '+56 9 7777 7777',
    cargo: 'Operador/a de planta',
    familia: 'Operativo',
    requisicionId: null,
    requisicionTitulo: null,
    fuente: 'portal',
    campana: '',
    respuestasFiltro: {},
    filtroEstado: 'pendiente',
    consentimientoVersion: 'v1',
    motivoRechazo: null,
    mensaje: 'Me interesa la planta.',
    cvUrl: null,
    cvNombre: null,
    estado: 'Pendiente',
    creadoEn: '2026-10-20T00:00:00Z',
    actualizadoEn: '2026-10-20T00:00:00Z',
    ...extra,
  };
}

export function renderEn(ui: ReactElement, { ruta = '/', patron = '*', rol = 'admin' as Rol } = {}) {
  return render(
    <MemoryRouter initialEntries={[ruta]}>
      <SesionProvider usuario={usuarioCon(rol)}>
        <Routes>
          <Route path={patron} element={ui} />
          <Route path="/solicitudes/:id" element={<p>Detalle abierto</p>} />
        </Routes>
      </SesionProvider>
    </MemoryRouter>,
  );
}
