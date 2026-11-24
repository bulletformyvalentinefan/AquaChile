import { describe, expect, it } from 'vitest';
import { ANALISTA } from '../../test/fakes.js';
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
  it('expone un catálogo distinto por rol', () => {
    expect(catalogoParaRol(herramientas, 'admin').length).toBe(herramientas.length);
    expect(catalogoParaRol(herramientas, 'analista').length).toBeGreaterThan(0);
    expect(catalogoParaRol(herramientas, 'analista').length).toBeLessThan(herramientas.length);
    expect(catalogoParaRol(herramientas, 'evaluador').length).toBeGreaterThan(0);
    expect(catalogoParaRol(herramientas, 'jefatura').length).toBeGreaterThan(0);

    const evaluador = catalogoParaRol(herramientas, 'evaluador').map((h) => h.nombre);
    const jefatura = catalogoParaRol(herramientas, 'jefatura').map((h) => h.nombre);
    expect(evaluador).toContain('registrar_evaluacion');
    expect(evaluador).not.toContain('listar_postulaciones');
    expect(jefatura).toContain('crear_requisicion');
    expect(jefatura).not.toContain('ver_ficha');
  });

  it('no promete búsquedas por cargo que el repositorio no hace', () => {
    expect(def('buscar_persona').descripcion).not.toContain('cargo');
  });

  it('acepta límites numéricos enviados como texto', () => {
    const parsed = def('listar_postulaciones').esquema.safeParse({ estado: 'Pendiente', limite: '5' });
    expect(parsed.success).toBe(true);
    expect(parsed.data).toMatchObject({ limite: 5 });
  });

  it('rechaza argumentos desconocidos', () => {
    const r = def('listar_postulaciones').esquema.safeParse({ limite: 5, borrar: true });
    expect(r.success).toBe(false);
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
