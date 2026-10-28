// Datos 100% ficticios para trabajar sin Supabase (nombres inventados, sin PII real).
import type { Solicitud } from './types';

const base = {
  requiereReferencias: false,
  cvNombre: 'cv.pdf',
  descriptorNombre: 'descriptor.pdf',
  aspectos: '',
  esReferido: false,
  fechaEntrevista: null,
  fechaEnvio: null,
  categoria: null,
  carpeta: null,
} satisfies Partial<Solicitud>;

export const SOLICITUDES_EJEMPLO: Solicitud[] = [
  { ...base, id: 'ej-1', creadaEn: '2026-10-01T10:00:00Z', reclutador: 'Camila Muñoz', candidato: 'Marcos Fonseca', origen: 'Externo', familia: 'Operativo calificado', cargo: 'Operador de máquina', ubicacion: 'Planta Puerto Natales', ceco: '4501', estado: 'Informe enviado', fechaEntrevista: '2026-10-02', fechaEnvio: '2026-10-03', categoria: 'Recomendado' },
  { ...base, id: 'ej-2', creadaEn: '2026-10-03T09:30:00Z', reclutador: 'Belén del Río', candidato: 'Ignacia Rivas', origen: 'Interno', familia: 'Profesional B C', cargo: 'Ingeniera de procesos', ubicacion: 'Oficina central', ceco: '1200', estado: 'Informe enviado', fechaEntrevista: '2026-10-04', fechaEnvio: '2026-10-06', categoria: 'Recomendado con observaciones' },
  { ...base, id: 'ej-3', creadaEn: '2026-10-07T14:00:00Z', reclutador: 'Cristóbal Bunster', candidato: 'Tomás Alarcón', origen: 'Externo', familia: 'Técnico B C', cargo: 'Técnico de mantención', ubicacion: 'Planta Calbuco', ceco: '3320', estado: 'Informe enviado', fechaEntrevista: '2026-10-08', fechaEnvio: '2026-10-09', categoria: 'No recomendado' },
  { ...base, id: 'ej-4', creadaEn: '2026-10-14T11:15:00Z', reclutador: 'Carolina Hott', candidato: 'Josefa Navarro', origen: 'Externo', familia: 'Supervisor A', cargo: 'Supervisora de turno', ubicacion: 'Planta Magallanes', ceco: '5110', requiereReferencias: true, estado: 'Entrevista realizada', fechaEntrevista: '2026-10-20' },
  { ...base, id: 'ej-5', creadaEn: '2026-10-20T08:45:00Z', reclutador: 'Daniela Machuca', candidato: 'Benjamín Sepúlveda', origen: 'Externo', familia: 'Operativo', cargo: 'Operario de planta', ubicacion: 'Planta Calbuco', ceco: '3300', esReferido: true, estado: 'Entrevista agendada', fechaEntrevista: '2026-10-30' },
  { ...base, id: 'ej-6', creadaEn: '2026-10-24T16:20:00Z', reclutador: 'Camila Muñoz', candidato: 'Catalina Ortiz', origen: 'Interno', familia: 'Administrativo', cargo: 'Asistente de remuneraciones', ubicacion: 'Oficina central', ceco: '1050', estado: 'Evaluación recibida' },
  { ...base, id: 'ej-7', creadaEn: '2026-10-26T10:05:00Z', reclutador: 'Belén del Río', candidato: 'Felipe Contreras', origen: 'Externo', familia: 'Jefatura', cargo: 'Jefe de producción', ubicacion: 'Planta Magallanes', ceco: '5000', aspectos: 'Indagar liderazgo de equipos grandes.', estado: 'Evaluación recibida' },
];
