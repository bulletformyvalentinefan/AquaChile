import type { FamiliaCargo } from './types';

export interface Vacante {
  id: string;
  cargo: string;
  area: string;
  familia: FamiliaCargo;
  ubicacion: string;
  jornada: string;
  descripcion: string;
  jobUrl: string;
}

export interface Area {
  nombre: string;
  descripcion: string;
  icono: string;
  pastel: 'mint' | 'blush' | 'peach';
}

// Ofertas vigentes al 31/10/2026 en trabajos.aquachile.com.
// La landing enlaza al portal para revisar todas las publicaciones.
export const VACANTES: Vacante[] = [
  {
    id: 'tecnico-mantenimiento-proceso',
    cargo: 'Técnico Mantenimiento Proceso',
    area: 'Industrial',
    familia: 'Técnico B C',
    ubicacion: 'Planta Calbuco, Los Lagos',
    jornada: 'Turno',
    descripcion: 'Mantén equipos y procesos operativos, cuidando la continuidad, la calidad y la seguridad.',
    jobUrl: 'https://trabajos.aquachile.com/job/LOS-LAGOS-TECNICO-MANTENIMIENTO-PROCESO-LOS/1337079162/',
  },
  {
    id: 'planificador-produccion',
    cargo: 'Planificador Producción',
    area: 'Industrial',
    familia: 'Profesional B C',
    ubicacion: 'Planta Magallanes, Puerto Natales',
    jornada: 'Jornada completa',
    descripcion: 'Planifica la producción y coordina recursos para cumplir los estándares de calidad y seguridad.',
    jobUrl: 'https://trabajos.aquachile.com/job/MAGALLANES-Planificador-Producci%C3%B3n-Puerto-Natales%2C-XII-regi%C3%B3n-MAGA/1334757962/',
  },
  {
    id: 'analista-logistica',
    cargo: 'Analista Logística',
    area: 'Comercial',
    familia: 'Profesional B C',
    ubicacion: 'Oficina Puerto Montt, Los Lagos',
    jornada: 'Jornada completa',
    descripcion: 'Coordina el flujo de productos y documentos, con foco en trazabilidad y cumplimiento.',
    jobUrl: 'https://trabajos.aquachile.com/job/LOS-LAGOS-ANALISTA-LOGISTICA-LOS/1336196762/',
  },
  {
    id: 'operador-maquina-quellon',
    cargo: 'Operador Máquina',
    area: 'Industrial',
    familia: 'Operativo',
    ubicacion: 'Planta Quellón, Chiloé',
    jornada: 'Turno',
    descripcion: 'Opera equipos de proceso, asegurando la calidad, la seguridad y el cuidado del producto.',
    jobUrl: 'https://trabajos.aquachile.com/job/LOS-LAGOS-Operador-Maquina-Planta-Quell%C3%B3n-Chilo%C3%A9-LOS/1337712462/',
  },
  {
    id: 'asistente-laboratorio',
    cargo: 'Asistente Laboratorio',
    area: 'Planta de Alimentos',
    familia: 'Técnico B C',
    ubicacion: 'Planta Alimentos, Pargua',
    jornada: 'Jornada completa',
    descripcion: 'Apoya el control de calidad y los análisis de laboratorio en la planta de alimentos.',
    jobUrl: 'https://trabajos.aquachile.com/job/LOS-LAGOS-Asistente-Laboratorio-Planta-Alimentos%2C-Pargua_-LOS/1337605762/',
  },
  {
    id: 'programa-practicas',
    cargo: 'Programa de Prácticas 2026',
    area: 'Prácticas y Memorias',
    familia: 'Profesional B C',
    ubicacion: 'Los Lagos',
    jornada: 'Práctica',
    descripcion: 'Primeras experiencias y proyectos de título para estudiantes que quieran aprender en terreno.',
    jobUrl: 'https://trabajos.aquachile.com/job/LOS-LAGOS-Programa-de-Pr%C3%A1cticas-2026/648191019/',
  },
];

export const AREAS: Area[] = [
  { nombre: 'Producción', descripcion: 'Centros de cultivo, pisciculturas y operación en terreno.', icono: 'waves', pastel: 'mint' },
  { nombre: 'Planta de Alimentos', descripcion: 'Producción de alimento y nutrición para nuestros peces.', icono: 'restaurant', pastel: 'blush' },
  { nombre: 'Industrial', descripcion: 'Plantas de proceso, mantención, calidad y seguridad.', icono: 'precision_manufacturing', pastel: 'peach' },
  { nombre: 'Comercial', descripcion: 'Gestión comercial, logística y servicio.', icono: 'storefront', pastel: 'mint' },
  { nombre: 'Cadena de Suministro', descripcion: 'Abastecimiento, planificación y flujo de materiales.', icono: 'local_shipping', pastel: 'blush' },
  { nombre: 'Personas', descripcion: 'Reclutamiento, desarrollo, bienestar y cultura.', icono: 'groups', pastel: 'peach' },
  { nombre: 'Administración y Finanzas', descripcion: 'Gestión administrativa, presupuesto y control.', icono: 'account_balance', pastel: 'mint' },
  { nombre: 'Asuntos Corporativos y Sustentabilidad', descripcion: 'Comunicación, comunidades y sostenibilidad.', icono: 'public', pastel: 'blush' },
  { nombre: 'Prácticas y Memorias', descripcion: 'Primeras experiencias y proyectos de título.', icono: 'school', pastel: 'peach' },
];

export function vacantePorCargo(cargo: string): Vacante | undefined {
  return VACANTES.find((v) => v.cargo === cargo);
}
