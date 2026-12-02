import { describe, expect, it, vi } from 'vitest';
import { ADMIN, ANALISTA, EVALUADORA, JEFATURA, postulacion, solicitud } from '../../test/fakes.js';
import { resultadoParaModelo } from './asistente.service.js';
import {
  buscarHerramienta,
  catalogoParaRol,
  crearHerramientas,
  type DepsHerramientas,
} from './asistente.herramientas.js';

const SOLICITUD = '20000000-0000-4000-8000-000000000001';

// El catálogo se inspecciona sin ejecutar herramientas: no necesita servicios.
const herramientas = crearHerramientas({} as DepsHerramientas);
const def = (nombre: string) => buscarHerramienta(herramientas, nombre)!;

describe('catálogo del agente', () => {
  it('expone el catálogo según el alcance de cada rol', () => {
    expect(catalogoParaRol(herramientas, 'admin').length).toBe(herramientas.length);
    expect(catalogoParaRol(herramientas, 'analista').map((h) => h.nombre)).not.toContain('cambiar_estado');
    expect(catalogoParaRol(herramientas, 'evaluador').map((h) => h.nombre)).toEqual(expect.arrayContaining([
      'buscar_persona', 'ver_ficha', 'ver_carpeta', 'ver_correos', 'ver_planner',
      'ver_estadisticas', 'cambiar_estado', 'mover_planner', 'agendar_entrevista',
    ]));
    expect(catalogoParaRol(herramientas, 'analista').map((h) => h.nombre)).toEqual(expect.arrayContaining([
      'buscar_postulaciones_ats', 'ver_postulacion', 'rechazar_postulaciones_por_filtro',
    ]));
    expect(catalogoParaRol(herramientas, 'evaluador').map((h) => h.nombre)).not.toContain('aceptar_postulacion');
    expect(catalogoParaRol(herramientas, 'evaluador').map((h) => h.nombre)).not.toContain('rechazar_postulaciones_por_filtro');
    expect(catalogoParaRol(herramientas, 'jefatura').map((h) => h.nombre)).toEqual(expect.arrayContaining([
      'buscar_persona', 'ver_ficha', 'ver_estadisticas',
    ]));
    // Jefatura ve todo en lectura, sin escrituras.
    expect(catalogoParaRol(herramientas, 'jefatura').map((h) => h.nombre)).toEqual(expect.arrayContaining([
      'ver_carpeta', 'ver_correos', 'ver_planner', 'buscar_postulacion',
    ]));
    expect(catalogoParaRol(herramientas, 'jefatura').map((h) => h.nombre)).not.toContain('cambiar_estado');
    expect(catalogoParaRol(herramientas, 'jefatura').map((h) => h.nombre)).not.toContain('mover_planner');
    expect(catalogoParaRol(herramientas, 'jefatura').map((h) => h.nombre)).not.toContain('agendar_entrevista');
  });

  it('no promete búsquedas por cargo que el repositorio no hace', () => {
    expect(def('buscar_persona').descripcion).not.toContain('cargo');
  });

  it('acepta límites numéricos enviados como texto', () => {
    const parsed = def('listar_postulaciones').esquema.safeParse({ estado: 'Pendiente', limite: '5' });
    expect(parsed.success).toBe(true);
    expect(parsed.data).toMatchObject({ limite: 5 });
  });

  it('permite buscar postulaciones pendientes sin ficha a admin y analista', async () => {
    expect(catalogoParaRol(herramientas, 'analista').map((h) => h.nombre)).toContain('buscar_postulacion');
    expect(catalogoParaRol(herramientas, 'evaluador').map((h) => h.nombre)).not.toContain('buscar_postulacion');
    expect(catalogoParaRol(herramientas, 'jefatura').map((h) => h.nombre)).toContain('buscar_postulacion');

    const pendiente = postulacion({ nombre: 'Andrés Carrasco Sáez', solicitudId: null });
    const listar = vi.fn(async () => [pendiente]);
    const conDatos = crearHerramientas({ postulaciones: { listar } } as unknown as DepsHerramientas);
    const resultado = await buscarHerramienta(conDatos, 'buscar_postulacion')!.ejecutar(
      { usuario: ANALISTA, conversacionId: 'c' },
      def('buscar_postulacion').esquema.parse({ q: 'Andrés Carrasco' }),
    ) as { total: number; postulaciones: { id: string; solicitudId: string | null }[] };

    expect(listar).toHaveBeenCalledWith(expect.objectContaining({ q: 'Andrés Carrasco', limit: 10 }));
    expect(resultado.total).toBe(1);
    expect(resultado.postulaciones[0]).toMatchObject({ id: pendiente.id, solicitudId: null });
  });

  it('expone listar_solicitudes a todos los roles sin confirmación', () => {
    for (const rol of ['admin', 'analista', 'evaluador', 'jefatura'] as const) {
      const herramienta = catalogoParaRol(herramientas, rol).find((h) => h.nombre === 'listar_solicitudes');
      expect(herramienta?.requiereConfirmacion).toBe(false);
    }
  });

  it('rechaza límites fuera de rango y argumentos inválidos al listar solicitudes', () => {
    const esquema = def('listar_solicitudes').esquema;
    expect(esquema.safeParse({ limite: 50 }).success).toBe(true);
    expect(esquema.safeParse({ limite: 51 }).success).toBe(false);
    expect(esquema.safeParse({ estado: 'Aprobada' }).success).toBe(false);
    expect(esquema.safeParse({ etapa: 'Otra etapa' }).success).toBe(false);
    expect(esquema.safeParse({ responsableId: 'no-es-uuid' }).success).toBe(false);
    expect(esquema.safeParse({ borrar: true }).success).toBe(false);
  });

  it('el evaluador solo lista sus solicitudes e ignora un responsable ajeno', async () => {
    const propia = solicitud({ responsableId: EVALUADORA.id });
    const listar = vi.fn(async () => [propia]);
    const conDatos = crearHerramientas({ solicitudes: { listar } } as unknown as DepsHerramientas);

    const resultado = await def('listar_solicitudes').esquema
      .parseAsync({ responsableId: '00000000-0000-4000-8000-000000000099' })
      .then((args) => buscarHerramienta(conDatos, 'listar_solicitudes')!.ejecutar(
        { usuario: EVALUADORA, conversacionId: 'c' },
        args,
      )) as { total: number; solicitudes: { id: string }[] };

    expect(listar).toHaveBeenCalledWith(expect.objectContaining({ responsableId: EVALUADORA.id }));
    expect(resultado.total).toBe(1);
    expect(resultado.solicitudes[0]).toMatchObject({ id: propia.id });
  });

  it('la jefatura lista todas las solicitudes con enlaces', async () => {
    const conEnlaces = solicitud({
      joinWebUrl: 'https://teams.test/reunion',
      sharepointFolderUrl: 'https://sharepoint.test/carpeta',
    });
    const listar = vi.fn(async () => [conEnlaces]);
    const conDatos = crearHerramientas({ solicitudes: { listar } } as unknown as DepsHerramientas);

    const resultado = await buscarHerramienta(conDatos, 'listar_solicitudes')!.ejecutar(
      { usuario: JEFATURA, conversacionId: 'c' },
      def('listar_solicitudes').esquema.parse({}),
    ) as { total: number; solicitudes: { joinWebUrl: string; carpeta: string }[] };

    expect(listar).toHaveBeenCalledWith(expect.objectContaining({ limit: 20 }));
    expect(listar).not.toHaveBeenCalledWith(expect.objectContaining({ jefaturaId: JEFATURA.id }));
    expect(resultado.solicitudes).toHaveLength(1);
    expect(resultado.solicitudes[0]).toMatchObject({
      joinWebUrl: 'https://teams.test/reunion',
      carpeta: 'https://sharepoint.test/carpeta',
    });
  });

  it('resuelve el responsable por nombre para consultar carga', async () => {
    const listar = vi.fn(async () => []);
    const usuarios = vi.fn(async () => [
      { id: '1b2d3ea4-ba7f-4f1e-b9a9-e355d6505c6e', nombre: 'Evaluador Dos', correo: 'evaluador2@aquachile.com', rol: 'evaluador' },
    ]);
    const conDatos = crearHerramientas({ solicitudes: { listar }, usuarios: { listar: usuarios } } as unknown as DepsHerramientas);

    await buscarHerramienta(conDatos, 'listar_solicitudes')!.ejecutar(
      { usuario: ANALISTA, conversacionId: 'c' },
      def('listar_solicitudes').esquema.parse({ responsable: 'Evaluador Dos' }),
    );

    expect(listar).toHaveBeenCalledWith(expect.objectContaining({
      responsableId: '1b2d3ea4-ba7f-4f1e-b9a9-e355d6505c6e',
    }));
  });

  it('rechaza argumentos desconocidos', () => {
    const r = def('listar_postulaciones').esquema.safeParse({ limite: 5, borrar: true });
    expect(r.success).toBe(false);
  });

  it('lista postulaciones de hoy con rango de fechas y total acotado', async () => {
    const pendiente = postulacion({ nombre: 'Andrés Carrasco Sáez', solicitudId: null });
    const listar = vi.fn(async () => [pendiente]);
    const contar = vi.fn(async () => 101);
    const conDatos = crearHerramientas({ postulaciones: { listar, contar } } as unknown as DepsHerramientas);

    const args = def('listar_postulaciones').esquema.parse({
      desde: '2026-11-30',
      hasta: '2026-11-30',
      limite: '5',
    });
    const resultado = await buscarHerramienta(conDatos, 'listar_postulaciones')!.ejecutar(
      { usuario: ANALISTA, conversacionId: 'c' },
      args,
    ) as { total: number; posiblementeHayMas: boolean };

    expect(listar).toHaveBeenCalledWith(expect.objectContaining({
      desde: '2026-11-30',
      hasta: '2026-11-30',
      limit: 5,
    }));
    expect(resultado.total).toBe(1);
    expect(resultado.posiblementeHayMas).toBe(false);
  });

  it('traduce los filtros nuevos de solicitudes al repositorio', async () => {
    const listar = vi.fn(async () => []);
    const conDatos = crearHerramientas({ solicitudes: { listar } } as unknown as DepsHerramientas);

    const args = def('listar_solicitudes').esquema.parse({
      q: 'operario',
      sinResponsable: true,
      entrevista: 'hoy',
      evaluacionPendiente: true,
      desde: '2026-11-30',
      hasta: '2026-11-30',
      limite: '10',
    });
    await buscarHerramienta(conDatos, 'listar_solicitudes')!.ejecutar(
      { usuario: ANALISTA, conversacionId: 'c' },
      args,
    );

    expect(listar).toHaveBeenCalledWith(expect.objectContaining({
      q: 'operario',
      sinResponsable: 'true',
      entrevista: 'hoy',
      evaluacionPendiente: 'true',
      desde: '2026-11-30',
      hasta: '2026-11-30',
      limit: 10,
    }));
  });

  it('no ofrece finalizar una solicitud, que exige evaluación completada', () => {
    const r = def('cambiar_estado').esquema.safeParse({ solicitudId: SOLICITUD, estado: 'Finalizada' });
    expect(r.success).toBe(false);
    expect(def('cambiar_estado').esquema.safeParse({ solicitudId: SOLICITUD, estado: 'En proceso' }).success).toBe(true);
  });

  it('valida una hora real al agendar la entrevista', () => {
    const base = { solicitudId: SOLICITUD, fecha: '2026-12-01' };
    expect(def('agendar_entrevista').esquema.safeParse({ ...base, hora: '09:30' }).success).toBe(true);
    expect(def('agendar_entrevista').esquema.safeParse({ ...base, hora: '24:00' }).success).toBe(false);
    expect(def('agendar_entrevista').esquema.safeParse({ ...base, hora: '9:30' }).success).toBe(false);
  });

  it('el evaluador no puede abrir la ficha de una solicitud ajena', async () => {
    const propia = solicitud({ id: SOLICITUD, responsableId: EVALUADORA.id });
    const ajena = solicitud({ id: '20000000-0000-4000-8000-000000000099', responsableId: '00000000-0000-4000-8000-000000000099' });
    const conDatos = crearHerramientas({
      solicitudes: {
        obtener: async (id: string) => (id === propia.id ? propia : ajena),
      },
      expediente: {
        obtener: async () => ({
          candidato: {
            id: propia.candidatoId, nombre: propia.candidatoNombre, correo: 'x@test.cl',
            telefono: '+56 9 1111 1111', cargo: propia.cargo, familia: propia.familia,
            creadoEn: '', actualizadoEn: '',
          },
          postulaciones: [], solicitudes: [propia, ajena], evaluaciones: [],
          documentos: [], mensajes: [], timeline: [],
        }),
      },
    } as unknown as DepsHerramientas);

    await expect(buscarHerramienta(conDatos, 'ver_ficha')!.ejecutar(
      { usuario: EVALUADORA, conversacionId: 'c' },
      { solicitudId: ajena.id },
    )).rejects.toMatchObject({ status: 404 });
  });

  it('lee el CV de una postulación pendiente sin ficha', async () => {
    const pendiente = postulacion({
      nombre: 'Benjamín Bustos Lagos',
      cvNombre: 'CV - Benjamín Bustos Lagos.pdf',
      cvUrl: 'https://example.test/cv.pdf',
      cvTexto: 'Experiencia coordinando equipos de operaciones y turnos.',
    });
    const obtenerDetalle = vi.fn(async () => pendiente);
    const conDatos = crearHerramientas({ postulaciones: { obtenerDetalle } } as unknown as DepsHerramientas);

    const resultado = await buscarHerramienta(conDatos, 'ver_postulacion')!.ejecutar(
      { usuario: ANALISTA, conversacionId: 'c' },
      { postulacionId: pendiente.id },
    );

    expect(obtenerDetalle).toHaveBeenCalledWith(pendiente.id);
    expect(resultado).toMatchObject({
      cvTexto: expect.stringContaining('equipos'),
      postulaciones: [expect.objectContaining({ cvNombre: 'CV - Benjamín Bustos Lagos.pdf' })],
    });
  });

  it('marca al modelo si una postulación tiene CV y texto', () => {
    const texto = resultadoParaModelo('buscar_postulacion', {
      total: 1,
      postulaciones: [{
        id: 'p1', nombre: 'Ana', cargo: 'Operador', familia: 'Operativo',
        estado: 'Pendiente', creadoEn: '2026-11-01T00:00:00Z', solicitudId: null,
        cvNombre: 'cv.pdf',
      }],
    });
    expect(texto).toContain('"tieneCv":true');
    expect(texto).toContain('"tieneTexto":true');
  });

  it('busca CV por ATS y solo rechaza los que no coinciden', async () => {
    const sinCoincidencia = postulacion({
      id: '40000000-0000-4000-8000-000000000001',
      coincidencias: [],
    });
    const conCoincidencia = postulacion({
      id: '40000000-0000-4000-8000-000000000002',
      coincidencias: ['maquinaria'],
    });
    const sinTexto = postulacion({
      id: '40000000-0000-4000-8000-000000000003',
      coincidencias: [],
      sinTexto: true,
    });
    const listar = vi.fn(async () => [sinCoincidencia, conCoincidencia, sinTexto]);
    const rechazar = vi.fn(async () => ({}));
    const conAts = crearHerramientas({
      postulaciones: { listar, rechazar },
    } as unknown as DepsHerramientas);

    const busqueda = buscarHerramienta(conAts, 'buscar_postulaciones_ats')!;
    await busqueda.ejecutar(
      { usuario: ANALISTA, conversacionId: 'c' },
      { cargo: 'Operario', keywords: ['maquinaria'], modo: 'todas', limite: 10 },
    );
    expect(listar).toHaveBeenCalledWith(expect.objectContaining({
      estado: 'Pendiente',
      cargo: 'Operario',
      keywords: ['maquinaria'],
      modo: 'todas',
      soloCoincidencias: false,
      limit: 10,
    }));

    const rechazo = buscarHerramienta(conAts, 'rechazar_postulaciones_por_filtro')!;
    expect(rechazo.requiereConfirmacion).toBe(true);
    expect(rechazo.resumir({
      postulacionIds: [sinCoincidencia.id],
      cargo: 'Operario',
      keywords: ['maquinaria'],
    })).toContain('no prueba');
    const resultado = await rechazo.ejecutar(
      { usuario: ANALISTA, conversacionId: 'c' },
      {
        postulacionIds: [sinCoincidencia.id, conCoincidencia.id, sinTexto.id],
        cargo: 'Operario',
        keywords: ['maquinaria'],
        modo: 'todas',
        motivo: '',
      },
    ) as { rechazadas: string[]; errores: { id: string }[] };

    expect(rechazar).toHaveBeenCalledWith(sinCoincidencia.id, '', ANALISTA);
    expect(rechazar).not.toHaveBeenCalledWith(conCoincidencia.id, '');
    expect(rechazar).not.toHaveBeenCalledWith(sinTexto.id, '');
    expect(resultado.rechazadas).toEqual([sinCoincidencia.id]);
    expect(resultado.errores).toHaveLength(2);
  });

  it('hereda el cargo de la postulación revisada para ATS', async () => {
    const postulacionId = '40000000-0000-4000-8000-000000000009';
    const obtenerDetalle = vi.fn(async () => postulacion({ id: postulacionId, cargo: 'Analista Logística' }));
    const listar = vi.fn(async () => []);
    const conAts = crearHerramientas({ postulaciones: { listar, obtenerDetalle } } as unknown as DepsHerramientas);

    const resultado = await buscarHerramienta(conAts, 'buscar_postulaciones_ats')!.ejecutar(
      { usuario: ANALISTA, conversacionId: 'c' },
      { postulacionId, keywords: ['logística'], modo: 'todas', limite: 10 },
    );

    expect(obtenerDetalle).toHaveBeenCalledWith(postulacionId);
    expect(listar).toHaveBeenCalledWith(expect.objectContaining({ cargo: 'Analista Logística' }));
    expect(resultado).toMatchObject({ filtro: { cargo: 'Analista Logística', postulacionId } });
  });

  it('permite al evaluador agendar su solicitud y no una ajena', async () => {
    const propia = solicitud({ id: '20000000-0000-4000-8000-000000000021', responsableId: EVALUADORA.id });
    const ajena = solicitud({ id: '20000000-0000-4000-8000-000000000022', responsableId: ADMIN.id });
    const obtener = vi.fn(async (id: string) => (id === propia.id ? propia : ajena));
    const agendar = vi.fn(async () => ({ solicitud: propia, joinWebUrl: null }));
    const conAgenda = crearHerramientas({
      solicitudes: { obtener },
      m365: { agendar },
    } as unknown as DepsHerramientas);
    const herramienta = buscarHerramienta(conAgenda, 'agendar_entrevista')!;

    await herramienta.ejecutar(
      { usuario: EVALUADORA, conversacionId: 'c' },
      { solicitudId: propia.id, fecha: '2026-12-10', hora: '10:00' },
    );
    expect(agendar).toHaveBeenCalledWith(propia.id, '2026-12-10', '10:00', EVALUADORA.correo);

    await expect(herramienta.ejecutar(
      { usuario: EVALUADORA, conversacionId: 'c' },
      { solicitudId: ajena.id, fecha: '2026-12-10', hora: '10:00' },
    )).rejects.toMatchObject({ status: 404 });
    expect(agendar).toHaveBeenCalledTimes(1);
  });

  it('limita el tablero de Planner para no inflar el mensaje', async () => {
    const tareas = Array.from({ length: 150 }, (_, i) => ({ id: String(i) }));
    const conPlanner = crearHerramientas({
      m365: { tablero: async () => ({ buckets: [], tareas }) },
    } as unknown as DepsHerramientas);
    const resultado = await buscarHerramienta(conPlanner, 'ver_planner')!.ejecutar(
      { usuario: ANALISTA, conversacionId: 'conversacion' },
      {},
    ) as { tareas: unknown[]; totalTareas: number; truncado: boolean };

    expect(resultado.tareas).toHaveLength(100);
    expect(resultado.totalTareas).toBe(150);
    expect(resultado.truncado).toBe(true);
  });
});
