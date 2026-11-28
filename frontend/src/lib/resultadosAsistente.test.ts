import { describe, expect, it } from 'vitest';
import {
  leerBusquedaPersona,
  leerCarpeta,
  leerCorreos,
  leerEstadisticas,
  leerFicha,
  leerPlanner,
  leerPostulaciones,
} from './resultadosAsistente';

describe('leerFicha', () => {
  it('lee una ficha completa', () => {
    const ficha = leerFicha({
      candidato: {
        id: 'c1',
        nombre: 'Ana Pérez',
        correo: 'ana@example.cl',
        telefono: '+56 9 1111 2222',
        cargo: 'Analista',
        familia: 'Administrativo',
      },
      solicitudes: [{
        id: 's1',
        cargo: 'Analista',
        familia: 'Administrativo',
        estado: 'En proceso',
        etapaPlanner: 'Entrevista Agendada',
        responsable: 'Luis Soto',
        fechaEntrevista: '2026-12-01',
        horaEntrevista: '10:30',
        joinWebUrl: 'https://teams.example/join',
        carpeta: 'https://sharepoint.example/carpeta',
        plannerTaskId: 't1',
        transcriptStatus: 'listo',
        informeIaEstado: 'generado',
      }],
      evaluaciones: [{
        id: 'e1',
        solicitudId: 's1',
        fecha: '2026-11-20',
        resultado: 'Recomendado',
        estado: 'Completada',
        observaciones: 'Buen ajuste',
      }],
      documentos: [{ tipo: 'cv', nombre: 'ana.pdf', url: 'https://docs.example/ana.pdf' }],
      proximaAccion: 'Registrar evaluación',
    });

    expect(ficha?.candidato.nombre).toBe('Ana Pérez');
    expect(ficha?.solicitudes[0].responsable).toBe('Luis Soto');
    expect(ficha?.evaluaciones[0].resultado).toBe('Recomendado');
    expect(ficha?.documentos[0].nombre).toBe('ana.pdf');
    expect(ficha?.proximaAccion).toBe('Registrar evaluación');
  });

  it('acepta una ficha sin listas y rellena los textos faltantes', () => {
    const ficha = leerFicha({ candidato: { id: 'c1', nombre: 42 } });
    expect(ficha?.candidato.nombre).toBe('');
    expect(ficha?.solicitudes).toEqual([]);
    expect(ficha?.evaluaciones).toEqual([]);
    expect(ficha?.documentos).toEqual([]);
    expect(ficha?.proximaAccion).toBe('');
  });

  it('devuelve null si no hay candidato o el valor es basura', () => {
    expect(leerFicha({ solicitudes: [] })).toBeNull();
    expect(leerFicha(null)).toBeNull();
    expect(leerFicha('texto')).toBeNull();
    expect(leerFicha([{ candidato: {} }])).toBeNull();
  });
});

describe('leerPostulaciones', () => {
  it('lee una lista con total', () => {
    const datos = leerPostulaciones({
      total: 2,
      postulaciones: [
        { id: 'p1', nombre: 'Ana', correo: 'ana@example.cl', estado: 'Pendiente', cvNombre: 'cv.pdf' },
        { id: 'p2', nombre: 'Beto', correo: 'beto@example.cl', estado: 'Aceptada', cvNombre: null },
      ],
    });
    expect(datos?.total).toBe(2);
    expect(datos?.postulaciones[1].nombre).toBe('Beto');
    expect(datos?.postulaciones[1].cvNombre).toBeNull();
  });

  it('usa el largo de la lista cuando falta el total', () => {
    const datos = leerPostulaciones({ postulaciones: [{ id: 'p1' }] });
    expect(datos?.total).toBe(1);
  });

  it('acepta una lista vacía y rechaza formas inválidas', () => {
    expect(leerPostulaciones({ total: 0, postulaciones: [] })).toEqual({ total: 0, postulaciones: [] });
    expect(leerPostulaciones({ postulaciones: 'nada' })).toBeNull();
    expect(leerPostulaciones({ total: 0 })).toBeNull();
    expect(leerPostulaciones(undefined)).toBeNull();
  });
});

describe('leerCarpeta', () => {
  const base = {
    ruta: '2026/11/Ana',
    url: 'https://sharepoint.example/ana',
    archivos: [
      { nombre: 'cv.pdf', esCarpeta: false, url: 'https://sharepoint.example/cv.pdf', tamano: 1200 },
      { nombre: 'Fotos', esCarpeta: true, url: null, tamano: null },
    ],
    documentos: [{ tipo: 'cv', nombre: 'cv.pdf', url: 'https://docs.example/cv.pdf' }],
  };

  it('lee archivos y documentos', () => {
    const carpeta = leerCarpeta(base);
    expect(carpeta?.ruta).toBe('2026/11/Ana');
    expect(carpeta?.archivos[0].tamano).toBe(1200);
    expect(carpeta?.archivos[1].esCarpeta).toBe(true);
    expect(carpeta?.archivos[1].url).toBeNull();
    expect(carpeta?.documentos[0].tipo).toBe('cv');
  });

  it('acepta una carpeta vacía', () => {
    expect(leerCarpeta({ ruta: 'x', archivos: [], documentos: [] })).toEqual({
      ruta: 'x',
      url: null,
      archivos: [],
      documentos: [],
    });
  });

  it('devuelve null si faltan las listas o el valor no es objeto', () => {
    expect(leerCarpeta({ ruta: 'x', archivos: [] })).toBeNull();
    expect(leerCarpeta({ archivos: [], documentos: {} })).toBeNull();
    expect(leerCarpeta('carpeta')).toBeNull();
  });
});

describe('leerBusquedaPersona', () => {
  it('lee los resultados con su solicitud asociada', () => {
    const datos = leerBusquedaPersona({
      total: 1,
      resultados: [{
        candidatoId: 'c1',
        nombre: 'Ana Pérez',
        correo: 'ana@example.cl',
        cargo: 'Analista',
        familia: 'Administrativo',
        solicitudId: 's1',
        estado: 'En proceso',
        etapaPlanner: 'Evaluación Recibida',
      }],
    });
    expect(datos?.resultados[0].solicitudId).toBe('s1');
    expect(datos?.resultados[0].etapaPlanner).toBe('Evaluación Recibida');
  });

  it('acepta resultados vacíos', () => {
    expect(leerBusquedaPersona({ total: 0, resultados: [] })).toEqual({ total: 0, resultados: [] });
  });

  it('devuelve null si no hay resultados o el valor es basura', () => {
    expect(leerBusquedaPersona({ total: 0 })).toBeNull();
    expect(leerBusquedaPersona({ resultados: {} })).toBeNull();
    expect(leerBusquedaPersona(123)).toBeNull();
  });
});

describe('leerCorreos', () => {
  it('lee los mensajes y sus estados de entrega', () => {
    const datos = leerCorreos({
      mensajes: [{
        destinatario: 'ana@example.cl',
        plantilla: 'entrevista_agendada',
        estado: 'enviado',
        entregaEstado: 'entregado',
        ultimoError: null,
        creadoEn: '2026-11-20T12:00:00.000Z',
      }],
    });
    expect(datos?.mensajes[0].plantilla).toBe('entrevista_agendada');
    expect(datos?.mensajes[0].entregaEstado).toBe('entregado');
    expect(datos?.mensajes[0].ultimoError).toBeNull();
  });

  it('acepta una bandeja vacía', () => {
    expect(leerCorreos({ mensajes: [] })).toEqual({ mensajes: [] });
  });

  it('devuelve null si mensajes no es una lista', () => {
    expect(leerCorreos({ mensajes: null })).toBeNull();
    expect(leerCorreos({})).toBeNull();
    expect(leerCorreos(null)).toBeNull();
  });
});

describe('leerPlanner', () => {
  it('lee columnas y tareas', () => {
    const datos = leerPlanner({
      buckets: [{ id: 'b1', nombre: 'Entrevista Agendada' }],
      tareas: [{
        id: 't1',
        titulo: 'Ana Pérez',
        bucketId: 'b1',
        bucketNombre: 'Entrevista Agendada',
        porcentaje: 50,
        inicio: null,
        vencimiento: '2026-12-01T00:00:00.000Z',
        creado: '2026-11-20T00:00:00.000Z',
        url: 'https://planner.example/t1',
        solicitudId: 's1',
        candidatoNombre: 'Ana Pérez',
        cargo: 'Analista',
        familia: 'Administrativo',
        estado: 'En proceso',
        etapaPlanner: 'Entrevista Agendada',
        fechaEntrevista: '2026-12-01',
        horaEntrevista: '10:30',
        joinWebUrl: null,
        responsableId: 'u1',
        responsableNombre: 'Luis Soto',
      }],
    });
    expect(datos?.buckets[0].nombre).toBe('Entrevista Agendada');
    expect(datos?.tareas[0].porcentaje).toBe(50);
    expect(datos?.tareas[0].responsableNombre).toBe('Luis Soto');
  });

  it('acepta un tablero vacío', () => {
    expect(leerPlanner({ buckets: [], tareas: [] })).toEqual({ buckets: [], tareas: [] });
  });

  it('devuelve null si falta una de las listas', () => {
    expect(leerPlanner({ buckets: [] })).toBeNull();
    expect(leerPlanner({ tareas: [] })).toBeNull();
    expect(leerPlanner({ buckets: {}, tareas: [] })).toBeNull();
  });
});

describe('leerEstadisticas', () => {
  it('lee el panel global', () => {
    const datos = leerEstadisticas({
      panel: {
        alcance: 'global',
        indicadores: {
          totalCandidatos: 10,
          pendientes: 2,
          enProceso: 3,
          finalizadas: 5,
          postulacionesPendientes: 4,
          sinResponsable: 1,
        },
      },
    });
    expect(datos?.alcance).toBe('global');
    expect(datos?.alcance === 'global' && datos.indicadores.postulacionesPendientes).toBe(4);
  });

  it('lee el panel del evaluador', () => {
    const datos = leerEstadisticas({
      panel: {
        alcance: 'asignado',
        indicadores: {
          asignadas: 6,
          enProceso: 2,
          entrevistasSemana: 3,
          evaluacionesCompletadas: 1,
        },
      },
    });
    expect(datos?.alcance).toBe('asignado');
    expect(datos?.alcance === 'asignado' && datos.indicadores.entrevistasSemana).toBe(3);
  });

  it('lee el panel de jefatura con sus requisiciones', () => {
    const datos = leerEstadisticas({
      panel: {
        alcance: 'jefatura',
        indicadores: { totalCandidatos: 8, pendientes: 1, enProceso: 2, finalizadas: 5 },
        requisiciones: {
          total: 2,
          enRevision: 1,
          publicadas: 1,
          cerradas: 0,
          items: [{ id: 'r1', codigo: 'RQ-1', titulo: 'Analista', cargo: 'Analista', estado: 'publicada', creadoEn: '2026-11-01' }],
        },
      },
    });
    expect(datos?.alcance).toBe('jefatura');
    expect(datos?.alcance === 'jefatura' && datos.requisiciones.items[0].codigo).toBe('RQ-1');
  });

  it('tolera indicadores faltantes como ceros', () => {
    const datos = leerEstadisticas({ panel: { alcance: 'global', indicadores: {} } });
    expect(datos?.indicadores).toEqual({
      totalCandidatos: 0,
      pendientes: 0,
      enProceso: 0,
      finalizadas: 0,
      postulacionesPendientes: 0,
      sinResponsable: 0,
    });
  });

  it('devuelve null si el panel, el alcance o los indicadores no coinciden', () => {
    expect(leerEstadisticas({ indicadores: {} })).toBeNull();
    expect(leerEstadisticas({ panel: { indicadores: {} } })).toBeNull();
    expect(leerEstadisticas({ panel: { alcance: 'global' } })).toBeNull();
    expect(leerEstadisticas({ panel: { alcance: 'otro', indicadores: {} } })).toBeNull();
    expect(leerEstadisticas(null)).toBeNull();
  });
});
