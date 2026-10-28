import { describe, expect, it, vi } from 'vitest';
import { archivo, storageEnMemoria } from '../test/utils';
import { SOLICITUDES_EJEMPLO } from './datos-ejemplo';
import { aFilaCambios, aFilaNueva, crearRepositorioLocal, crearRepositorioSupabase } from './repositorio';
import { SOLICITUD_VACIA } from './solicitudes';
import type { SolicitudInput } from './types';

const input: SolicitudInput = {
  ...SOLICITUD_VACIA,
  reclutador: 'Belén del Río',
  candidato: '  Ana Pérez ',
  origen: 'Interno',
  familia: 'Administrativo',
  cargo: 'Asistente',
  ubicacion: 'Oficina central',
  ceco: '1050',
  cv: archivo('cv.pdf'),
  descriptor: archivo('d.pdf'),
  esReferido: true,
};

describe('repositorio local', () => {
  it('parte con los datos de ejemplo', async () => {
    const repo = crearRepositorioLocal(storageEnMemoria());
    expect(await repo.listar()).toHaveLength(SOLICITUDES_EJEMPLO.length);
  });

  it('crea en estado inicial y persiste en el storage', async () => {
    const storage = storageEnMemoria();
    const repo = crearRepositorioLocal(storage);
    const nueva = await repo.crear(input);
    expect(nueva.estado).toBe('Evaluación recibida');
    // "Es referido" solo aplica a candidatos externos.
    expect(nueva.esReferido).toBe(false);
    const otroRepo = crearRepositorioLocal(storage);
    expect((await otroRepo.listar())[0].id).toBe(nueva.id);
  });

  it('actualiza y falla si el id no existe', async () => {
    const repo = crearRepositorioLocal(storageEnMemoria());
    const act = await repo.actualizar('ej-6', { estado: 'Entrevista agendada', fechaEntrevista: '2026-11-01' });
    expect(act).toMatchObject({ estado: 'Entrevista agendada', fechaEntrevista: '2026-11-01' });
    await expect(repo.actualizar('no-existe', {})).rejects.toThrow('no encontrada');
  });
});

describe('mapeo a columnas de Supabase', () => {
  it('convierte a snake_case y limpia espacios', () => {
    const fila = aFilaNueva(input);
    expect(fila.candidato).toBe('Ana Pérez');
    expect(fila).toMatchObject({ requiere_referencias: false, cv_nombre: 'cv.pdf', es_referido: false });
  });

  it('solo envía los cambios presentes', () => {
    expect(aFilaCambios({ estado: 'Entrevista realizada' })).toEqual({ estado: 'Entrevista realizada' });
    expect(aFilaCambios({ categoria: null, fechaEnvio: '2026-10-10' })).toEqual({ categoria: null, fecha_envio: '2026-10-10' });
  });
});

describe('repositorio Supabase (cliente simulado)', () => {
  it('lista ordenado y traduce las filas', async () => {
    const order = vi.fn().mockResolvedValue({
      data: [{ id: 'x', creada_en: '2026-10-01T00:00:00Z', candidato: 'Ana', cv_nombre: 'cv.pdf', estado: 'Informe enviado', fecha_envio: '2026-10-02' }],
      error: null,
    });
    const from = vi.fn(() => ({ select: () => ({ order }) }));
    const repo = crearRepositorioSupabase({ from } as never);

    const [s] = await repo.listar();
    expect(from).toHaveBeenCalledWith('solicitudes');
    expect(order).toHaveBeenCalledWith('creada_en', { ascending: false });
    expect(s).toMatchObject({ id: 'x', candidato: 'Ana', cvNombre: 'cv.pdf', fechaEnvio: '2026-10-02' });
  });

  it('propaga el error de Supabase', async () => {
    const from = vi.fn(() => ({ select: () => ({ order: () => Promise.resolve({ data: null, error: { message: 'permiso denegado' } }) }) }));
    const repo = crearRepositorioSupabase({ from } as never);
    await expect(repo.listar()).rejects.toThrow('permiso denegado');
  });
});

// Cliente Supabase simulado con lo mínimo que usa prepararCarpeta.
function clienteFalso({ existentes = [] as object[], copyError = null as object | null, uploadError = null as object | null } = {}) {
  const llamadas = { upload: [] as unknown[][], copy: [] as unknown[][], insert: [] as Record<string, unknown>[], update: [] as unknown[] };
  const cliente = {
    from(tabla: string) {
      if (tabla === 'documentos')
        return {
          select: () => ({ eq: () => ({ order: async () => ({ data: existentes, error: null }) }) }),
          insert: (fila: Record<string, unknown>) => {
            llamadas.insert.push(fila);
            return { select: () => ({ single: async () => ({ data: { id: `doc-${llamadas.insert.length}`, creado_en: '2026-10-28', ...fila }, error: null }) }) };
          },
        };
      return {
        update: (fila: object) => {
          llamadas.update.push(fila);
          return { eq: () => ({ select: () => ({ single: async () => ({ data: { id: 'ej-1', ...fila }, error: null }) }) }) };
        },
      };
    },
    storage: {
      from: (bucket: string) => ({
        upload: async (ruta: string, _f: File, opts: object) => (llamadas.upload.push([bucket, ruta, opts]), { error: uploadError }),
        copy: async (desde: string, hasta: string, opts: object) => (llamadas.copy.push([bucket, desde, hasta, opts]), { error: copyError }),
        createSignedUrl: async (ruta: string) => ({ data: { signedUrl: `https://firmada/${ruta}` }, error: null }),
      }),
    },
  };
  return { cliente: cliente as never, llamadas };
}

describe('Etapa 1: carpeta en Supabase Storage', () => {
  const marcos = SOLICITUDES_EJEMPLO[0]; // Camila Muñoz · Operativo calificado · 2026-10
  const carpeta = 'Camila Munoz/2026-10/Marcos Fonseca - Operador de maquina';
  const archivos = { cv: archivo('Mi CV.pdf', 100), descriptor: archivo('desc.docx', 50) };

  it('sube CV y descriptor, copia las plantillas de su familia y guarda la carpeta', async () => {
    const { cliente, llamadas } = clienteFalso();
    const r = await crearRepositorioSupabase(cliente).prepararCarpeta(marcos, archivos);

    expect(r.errores).toEqual([]);
    expect(r.carpeta).toBe(carpeta);
    expect(llamadas.upload).toEqual([
      ['documentos', `${carpeta}/CV.pdf`, { contentType: 'application/pdf', upsert: false }],
      ['documentos', `${carpeta}/Descriptor.docx`, expect.objectContaining({ upsert: false })],
    ]);
    expect(llamadas.copy).toEqual([
      ['plantillas', 'informe-operativo.xlsx', `${carpeta}/Informe psicolaboral.xlsx`, { destinationBucket: 'documentos' }],
      ['plantillas', 'pauta-operativo.docx', `${carpeta}/Pauta de entrevista.docx`, { destinationBucket: 'documentos' }],
    ]);
    expect(llamadas.insert.map((f) => f.tipo)).toEqual(['cv', 'descriptor', 'informe', 'pauta']);
    expect(llamadas.update).toEqual([{ carpeta }]);
    expect(r.documentos).toHaveLength(4);
  });

  it('al reintentar solo hace lo que falta', async () => {
    const existentes = ['cv', 'descriptor', 'informe'].map((tipo) => ({ id: tipo, solicitud_id: 'ej-1', tipo, ruta: 'x', nombre: 'x', bytes: 1, creado_en: 'x' }));
    const { cliente, llamadas } = clienteFalso({ existentes });
    const r = await crearRepositorioSupabase(cliente).prepararCarpeta({ ...marcos, carpeta }, {});

    expect(llamadas.upload).toHaveLength(0);
    expect(llamadas.copy).toHaveLength(1);
    expect(llamadas.update).toHaveLength(0);
    expect(r.errores).toEqual([]);
  });

  it('informa qué falló sin perder lo que sí se guardó', async () => {
    const { cliente, llamadas } = clienteFalso({ copyError: { message: 'Object not found' } });
    const r = await crearRepositorioSupabase(cliente).prepararCarpeta(marcos, { cv: archivos.cv });

    expect(r.documentos.map((d) => d.tipo)).toEqual(['cv']);
    expect(r.errores).toEqual([
      'Descriptor de cargo: falta adjuntar el archivo',
      'Informe psicolaboral (Excel): no se encontró la plantilla "informe-operativo.xlsx" en el bucket "plantillas"',
      'Pauta de entrevista (Word): no se encontró la plantilla "pauta-operativo.docx" en el bucket "plantillas"',
    ]);
    expect(llamadas.update).toEqual([{ carpeta }]);
  });

  it('un archivo que ya existe (reintento) no es error', async () => {
    const { cliente } = clienteFalso({ uploadError: { message: 'The resource already exists', statusCode: '409' } });
    const r = await crearRepositorioSupabase(cliente).prepararCarpeta(marcos, archivos);
    expect(r.errores).toEqual([]);
  });

  it('genera un enlace firmado de descarga', async () => {
    const { cliente } = clienteFalso();
    const url = await crearRepositorioSupabase(cliente).urlDescarga({ id: 'd', solicitudId: 'ej-1', tipo: 'cv', ruta: `${carpeta}/CV.pdf`, nombre: 'CV.pdf', bytes: 1, creadoEn: '' });
    expect(url).toBe(`https://firmada/${carpeta}/CV.pdf`);
  });
});

describe('Etapa 1: carpeta en modo local', () => {
  it('registra los 4 documentos y la ruta, sin descargas', async () => {
    const repo = crearRepositorioLocal(storageEnMemoria());
    const s = await repo.crear(input);
    const r = await repo.prepararCarpeta(s, { cv: input.cv, descriptor: input.descriptor });

    expect(r.errores).toEqual([]);
    expect(r.carpeta).toMatch(/^Belen del Rio\/\d{4}-\d{2}\/Ana Perez - Asistente$/);
    expect((await repo.listarDocumentos(s.id)).map((d) => d.nombre)).toEqual(['CV.pdf', 'Descriptor.pdf', 'Informe psicolaboral.xlsx', 'Pauta de entrevista.docx']);
    expect((await repo.listar())[0].carpeta).toBe(r.carpeta);
    expect(await repo.urlDescarga(r.documentos[0])).toBeNull();
  });
});
