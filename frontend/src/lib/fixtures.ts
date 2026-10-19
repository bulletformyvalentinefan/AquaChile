// Fixtures 100% ficticios para el modo demo. Prohibido PII real (ERS §10.1).
// No se mezclan con la API real: solo los usa createDemoApi().
import { ANALISTAS, RECLUTADORES_5, UBICACIONES, FAMILIAS_14 } from './constants';
import type { PostulacionPublica, Solicitud } from './types';
import { crearExpiracion } from './logic';
import { idDemo } from './ids';

let seq = 1000;
let randomSeed = 7;
const rnd = () => {
  randomSeed = (randomSeed * 1103515245 + 12345) % 2147483648;
  return randomSeed / 2147483648;
};

/** UUID estable del analista demo según su posición en ANALISTAS. */
export function idAnalistaDemo(nombre: string): string {
  return idDemo(900 + Math.max(0, ANALISTAS.indexOf(nombre as (typeof ANALISTAS)[number])));
}

function mk(parcial: Partial<Solicitud> = {}): Solicitud {
  const numero = seq++;
  const id = idDemo(numero);
  const familia = parcial.familia ?? FAMILIAS_14[Math.floor(rnd() * FAMILIAS_14.length)];
  const analista = parcial.analista ?? ANALISTAS[Math.floor(rnd() * ANALISTAS.length)];
  const fechaSol = parcial.fechaSol ?? `2026-0${7 + Math.floor(rnd() * 3)}-1${Math.floor(rnd() * 9)}`;
  return {
    id,
    version: 1,
    nombre: parcial.nombre ?? `Candidato ${numero}`,
    reclutador: parcial.reclutador ?? RECLUTADORES_5[Math.floor(rnd() * RECLUTADORES_5.length)],
    analistaId: idAnalistaDemo(analista),
    analista,
    evaluadorId: '',
    evaluador: '',
    origen: parcial.origen ?? (rnd() < 0.7 ? 'EXTERNO' : 'INTERNO'),
    familia,
    cargo: parcial.cargo ?? familia,
    ubicacion: parcial.ubicacion ?? UBICACIONES[Math.floor(rnd() * UBICACIONES.length)],
    requiereRef: parcial.requiereRef ?? (rnd() < 0.3 ? 'SÍ' : 'NO'),
    ceco: parcial.ceco ?? `40${100 + Math.floor(rnd() * 800)}`,
    cv: parcial.cv ?? '',
    aspectos: parcial.aspectos ?? '',
    referido: parcial.referido ?? 'NO',
    mes: fechaSol.slice(0, 7),
    fechaSol,
    fechaEntrev: parcial.fechaEntrev ?? '',
    fechaEnvio: parcial.fechaEnvio ?? '',
    categoria: parcial.categoria ?? '',
    ajuste: parcial.ajuste ?? '',
    estado: parcial.estado ?? 'Evaluación Recibida',
  };
}

export function seedSolicitudes(): Solicitud[] {
  seq = 1000;
  randomSeed = 7;
  const base: Solicitud[] = [
    mk({ nombre: 'FELIPE ANDRADE', familia: 'OPERATIVO CALIFICADO AM', cargo: 'OPERADOR DE MÁQUINA', reclutador: 'Camila Muñoz', analista: 'Fernanda Soto', fechaSol: '2026-09-12', origen: 'EXTERNO', ubicacion: 'PLANTA PUERTO NATALES', estado: 'Evaluación Recibida', aspectos: 'FUNCIONES, CONFIDENCIALIDAD' }),
    mk({ nombre: 'TOMÁS HERRERA', familia: 'SUPERVISOR A', cargo: 'SUPERVISOR A', fechaSol: '2026-09-08', estado: 'Entrevista Agendada', fechaEntrev: '2026-09-09T15:30:00.000Z' }),
    mk({ nombre: 'PABLO ARAYA', familia: 'PROFESIONAL B', cargo: 'PROFESIONAL B', fechaSol: '2026-09-05', estado: 'Entrevista Realizada' }),
    mk({ nombre: 'CAROLINA MÉNDEZ', familia: 'TÉCNICO B C', cargo: 'TÉCNICO B C', fechaSol: '2026-09-17', estado: 'Informe enviado', categoria: 'Recomendado', ajuste: 'ALTO', fechaEnvio: '2026-09-20' }),
  ];
  for (let i = 0; i < 70; i++) base.push(mk({}));
  return base;
}

// 5 postulaciones públicas: 2 pendientes, 1 expirada, 1 aceptada, 1 rechazada
export function seedPostulaciones(): PostulacionPublica[] {
  const ahora = '2026-09-29T12:00:00.000Z';
  const mkP = (p: Partial<PostulacionPublica> & { id: string; createdAt: string }): PostulacionPublica => ({
    nombreCompleto: 'Postulante Demo',
    correoHash: 'hash-demo',
    cargoInteres: 'OPERARIO',
    familiaCargo: 'OPERATIVO',
    cvRef: 'CV_demo.pdf',
    estado: 'PENDIENTE',
    motivoRechazo: '',
    ipHash: 'ip-hash-demo',
    decidedBy: '',
    decidedAt: '',
    expiresAt: crearExpiracion(p.createdAt),
    ...p,
  });
  return [
    mkP({ id: idDemo(1), nombreCompleto: 'Camila Rojas', cargoInteres: 'OPERADOR DE MÁQUINA', familiaCargo: 'OPERATIVO CALIFICADO AM', createdAt: '2026-09-28T10:00:00.000Z' }),
    mkP({ id: idDemo(2), nombreCompleto: 'Diego Paredes', cargoInteres: 'TÉCNICO B C', familiaCargo: 'TÉCNICO B C', createdAt: '2026-09-27T10:00:00.000Z' }),
    mkP({ id: idDemo(3), nombreCompleto: 'Ana Cárdenas', cargoInteres: 'ADMINISTRATIVO', familiaCargo: 'ADMINISTRATIVO', createdAt: '2026-09-01T10:00:00.000Z', estado: 'EXPIRADA', cvRef: null }),
    mkP({ id: idDemo(4), nombreCompleto: 'Luis Fuentes', cargoInteres: 'SUPERVISOR A', familiaCargo: 'SUPERVISOR A', createdAt: '2026-09-20T10:00:00.000Z', estado: 'ACEPTADA', decidedBy: 'Valentina Paredes', decidedAt: ahora }),
    mkP({ id: idDemo(5), nombreCompleto: 'Sara Molina', cargoInteres: 'OPERARIO', familiaCargo: 'OPERATIVO', createdAt: '2026-09-18T10:00:00.000Z', estado: 'RECHAZADA', motivoRechazo: 'Perfil no calza con cargo', decidedBy: 'Valentina Paredes', decidedAt: ahora }),
  ];
}
