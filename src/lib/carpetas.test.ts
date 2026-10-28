import { describe, expect, it } from 'vitest';
import { archivo } from '../test/utils';
import { documentosFaltantes, formatoBytes, mimeDe, nombreDocumento, rutaCarpeta, segmento, validarArchivo } from './carpetas';
import { FAMILIAS_CARGO } from './constants';
import { GRUPO_POR_FAMILIA, plantillasDe } from './plantillas';

describe('rutaCarpeta', () => {
  it('sigue el patrón reclutador / mes / candidato - cargo', () => {
    const ruta = rutaCarpeta({ reclutador: 'Camila Muñoz', creadaEn: '2026-09-11T10:00:00Z', candidato: 'Marcos Fonseca', cargo: 'Operador de máquina' });
    expect(ruta).toBe('Camila Munoz/2026-09/Marcos Fonseca - Operador de maquina');
  });

  it('quita caracteres que Storage no acepta', () => {
    expect(segmento('  José  Ñúñez / O\'Brien #1 ')).toBe('Jose Nunez OBrien 1');
  });
});

describe('nombres de documentos', () => {
  it('conserva la extensión del archivo subido', () => {
    expect(nombreDocumento('cv', 'Mi CV final.DOCX')).toBe('CV.docx');
    expect(nombreDocumento('descriptor', 'desc.pdf')).toBe('Descriptor.pdf');
    expect(nombreDocumento('informe')).toBe('Informe psicolaboral.xlsx');
    expect(nombreDocumento('pauta')).toBe('Pauta de entrevista.docx');
  });

  it('asigna el MIME según la extensión', () => {
    expect(mimeDe('a.pdf')).toBe('application/pdf');
    expect(mimeDe('a.xlsx')).toContain('spreadsheetml');
    expect(mimeDe('sin-extension')).toBe('application/octet-stream');
  });
});

describe('validarArchivo', () => {
  it('acepta PDF/Word hasta 5 MB', () => {
    expect(validarArchivo(archivo('cv.pdf', 5 * 1024 * 1024), 'CV')).toBeUndefined();
  });
  it('rechaza ausente, otro formato, vacío o muy grande', () => {
    expect(validarArchivo(null, 'CV')).toBe('Adjunta el CV');
    expect(validarArchivo(archivo('cv.exe'), 'CV')).toMatch(/PDF o Word/);
    expect(validarArchivo(archivo('cv.pdf', 0), 'CV')).toMatch(/vacío/);
    expect(validarArchivo(archivo('cv.pdf', 6 * 1024 * 1024), 'CV')).toMatch(/5 MB/);
  });
});

describe('documentos de la carpeta', () => {
  it('lista los que faltan en orden', () => {
    expect(documentosFaltantes([])).toEqual(['cv', 'descriptor', 'informe', 'pauta']);
    expect(documentosFaltantes([{ tipo: 'cv' }, { tipo: 'pauta' }])).toEqual(['descriptor', 'informe']);
  });
  it('formatea tamaños', () => {
    expect(formatoBytes(null)).toBe('');
    expect(formatoBytes(500)).toBe('500 B');
    expect(formatoBytes(2048)).toBe('2 KB');
    expect(formatoBytes(3 * 1024 * 1024)).toBe('3.0 MB');
  });
});

describe('plantillas por familia de cargo', () => {
  it('las 14 familias tienen plantilla asignada', () => {
    expect(Object.keys(GRUPO_POR_FAMILIA).sort()).toEqual([...FAMILIAS_CARGO].sort());
  });

  it('elige informe y pauta según la familia', () => {
    expect(plantillasDe('Operativo calificado')).toEqual({ grupo: 'operativo', informe: 'informe-operativo.xlsx', pauta: 'pauta-operativo.docx' });
    expect(plantillasDe('Supervisor A').grupo).toBe('profesional');
    expect(plantillasDe('Gerente de unidad').informe).toBe('informe-liderazgo.xlsx');
  });
});
