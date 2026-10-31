import type { FamiliaCargo } from './types';

export interface Vacante {
  id: string;
  cargo: string;
  familia: FamiliaCargo;
  ubicacion: string;
  jornada: string;
  descripcion: string;
}

export const VACANTES: Vacante[] = [
  {
    id: 'operador-planta',
    cargo: 'Operador/a de planta',
    familia: 'Operativo',
    ubicacion: 'Puerto Montt',
    jornada: 'Turno completo',
    descripcion: 'Apoya la operación diaria de nuestras plantas de proceso, cuidando la calidad y la seguridad.',
  },
  {
    id: 'tecnico-mantencion',
    cargo: 'Técnico/a de mantención',
    familia: 'Técnico B C',
    ubicacion: 'Calbuco',
    jornada: 'Turno completo',
    descripcion: 'Mantén equipos e instalaciones operativas, con foco en la prevención y la mejora continua.',
  },
  {
    id: 'ingeniero-procesos',
    cargo: 'Ingeniero/a de procesos',
    familia: 'Profesional B C',
    ubicacion: 'Puerto Montt',
    jornada: 'Jornada completa',
    descripcion: 'Optimiza procesos productivos y acompaña la implementación de mejoras en terreno.',
  },
  {
    id: 'supervisor-turno',
    cargo: 'Supervisor/a de turno',
    familia: 'Supervisor A',
    ubicacion: 'Magallanes',
    jornada: 'Turno completo',
    descripcion: 'Lidera equipos de producción, promoviendo el cuidado de las personas y del entorno.',
  },
];

export function vacantePorCargo(cargo: string): Vacante | undefined {
  return VACANTES.find((v) => v.cargo === cargo);
}
