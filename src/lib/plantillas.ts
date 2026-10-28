// Qué plantilla de informe (Excel) y pauta de entrevista (Word) corresponde a cada
// familia de cargo. Los archivos viven en plantillas/ y se suben al bucket `plantillas`.
// Sin imports de valores para que scripts/generar-plantillas.mjs pueda importarlo con Node.
import type { FamiliaCargo } from './types';

export type GrupoPlantilla = 'operativo' | 'profesional' | 'liderazgo';

export const GRUPOS: Record<GrupoPlantilla, string> = {
  operativo: 'Operativos, administrativos y técnicos',
  profesional: 'Profesionales y supervisores',
  liderazgo: 'Jefaturas y gerencias',
};

export const GRUPO_POR_FAMILIA: Record<FamiliaCargo, GrupoPlantilla> = {
  Operativo: 'operativo',
  'Operativo calificado': 'operativo',
  'Operativo calificado AM': 'operativo',
  Administrativo: 'operativo',
  'Técnico B C': 'operativo',
  'Técnico A': 'operativo',
  'Profesional B C': 'profesional',
  'Profesional A': 'profesional',
  'Profesional B': 'profesional',
  'Supervisor A': 'profesional',
  Jefatura: 'liderazgo',
  Subgerente: 'liderazgo',
  Gerente: 'liderazgo',
  'Gerente de unidad': 'liderazgo',
};

export function archivoInforme(grupo: GrupoPlantilla): string {
  return `informe-${grupo}.xlsx`;
}

export function archivoPauta(grupo: GrupoPlantilla): string {
  return `pauta-${grupo}.docx`;
}

export function plantillasDe(familia: FamiliaCargo): { grupo: GrupoPlantilla; informe: string; pauta: string } {
  const grupo = GRUPO_POR_FAMILIA[familia];
  return { grupo, informe: archivoInforme(grupo), pauta: archivoPauta(grupo) };
}

export const COMPETENCIAS = ['Adaptación', 'Comunicación', 'Trabajo en equipo', 'Responsabilidad', 'Ajuste técnico'] as const;

// Celdas del Excel donde va cada sección (base para la Etapa 2).
export const CELDAS_INFORME = {
  candidato: 'B4',
  cargo: 'B5',
  familia: 'B6',
  reclutador: 'B7',
  fechaEntrevista: 'B8',
  // Competencias: fila 11 a 15 → A nombre, B puntaje 1-5, C evidencia.
  primeraFilaCompetencias: 11,
  sintesis: 'B18',
  fortalezas: 'B19',
  brechas: 'B20',
  ajuste: 'B21',
  categoria: 'B22',
} as const;

// Preguntas de profundización (formato STAR) por grupo y competencia.
export const PREGUNTAS: Record<GrupoPlantilla, Record<(typeof COMPETENCIAS)[number], string[]>> = {
  operativo: {
    Adaptación: [
      'Cuéntame de una vez en que cambiaron tu turno o tus tareas con poco aviso. ¿Qué hiciste?',
      '¿Cómo aprendiste a usar una máquina o procedimiento nuevo? ¿Cuánto te tomó?',
    ],
    Comunicación: [
      'Describe una situación en que tuviste que avisar un problema a tu supervisor. ¿Cómo lo comunicaste?',
      '¿Cómo entregas el turno a un compañero para que no se pierda información?',
    ],
    'Trabajo en equipo': [
      'Háblame de una vez en que un compañero necesitó ayuda para cumplir la meta del turno.',
      '¿Qué haces cuando no estás de acuerdo con cómo un compañero hace una tarea?',
    ],
    Responsabilidad: [
      'Cuéntame de una ocasión en que detectaste un riesgo de seguridad. ¿Qué acciones tomaste?',
      '¿Qué haces cuando sabes que no vas a alcanzar a terminar una tarea a tiempo?',
    ],
    'Ajuste técnico': [
      '¿Qué equipos o herramientas has operado y en qué condiciones?',
      'Describe una falla que hayas resuelto. ¿Cómo identificaste la causa?',
    ],
  },
  profesional: {
    Adaptación: [
      'Describe un proyecto en que cambiaron los objetivos a mitad de camino. ¿Cómo lo replanificaste?',
      '¿Cómo te actualizas cuando cambia una normativa o tecnología de tu área?',
    ],
    Comunicación: [
      'Cuéntame de una vez en que tuviste que explicar un tema técnico a alguien sin tu formación.',
      'Describe una conversación difícil con un cliente interno. ¿Cuál fue el resultado?',
    ],
    'Trabajo en equipo': [
      'Háblame de un logro que dependió de coordinar a varias áreas. ¿Cuál fue tu rol?',
      '¿Cómo manejaste un conflicto entre miembros de tu equipo?',
    ],
    Responsabilidad: [
      'Cuéntame de un error que cometiste en tu trabajo. ¿Cómo lo enfrentaste?',
      'Describe una decisión que tomaste con información incompleta. ¿Qué consideraste?',
    ],
    'Ajuste técnico': [
      '¿Qué indicadores medías en tu último cargo y cómo los mejoraste?',
      'Describe el problema técnico más complejo que hayas resuelto. ¿Qué método usaste?',
    ],
  },
  liderazgo: {
    Adaptación: [
      'Describe un cambio organizacional que te tocó liderar. ¿Cómo manejaste la resistencia?',
      'Cuéntame de una estrategia que tuviste que abandonar. ¿Cómo lo decidiste?',
    ],
    Comunicación: [
      '¿Cómo comunicaste una mala noticia a tu equipo? ¿Qué cuidaste?',
      'Describe una negociación importante con otra gerencia o con un proveedor.',
    ],
    'Trabajo en equipo': [
      'Háblame de cómo formaste o reestructuraste un equipo. ¿Qué criterios usaste?',
      '¿Cómo desarrollas a las personas que tienen bajo desempeño?',
    ],
    Responsabilidad: [
      'Cuéntame de un resultado negativo de tu área. ¿Cómo respondiste ante tus superiores?',
      'Describe una decisión ética difícil que hayas tenido que tomar.',
    ],
    'Ajuste técnico': [
      '¿Qué presupuesto y dotación administraste y con qué resultados?',
      'Describe cómo planificaste la producción o la operación de tu área para un periodo crítico.',
    ],
  },
};
