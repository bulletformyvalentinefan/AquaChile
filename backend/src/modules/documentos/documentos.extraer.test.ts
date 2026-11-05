import { describe, expect, it } from 'vitest';
import * as XLSX from 'xlsx';
import { extraerTexto } from './documentos.extraer.js';

describe('extraerTexto', () => {
  it('extrae las celdas de un Excel', async () => {
    const libro = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(libro, XLSX.utils.aoa_to_sheet([['Cargo', 'Operador'], ['Experiencia', '3 años']]), 'Escalas');
    const buffer = XLSX.write(libro, { type: 'buffer', bookType: 'xlsx' }) as Buffer;

    const texto = await extraerTexto(buffer, 'informe.xlsx', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    expect(texto).toContain('Operador');
    expect(texto).toContain('3 años');
  });

  it('devuelve null si el contenido no se puede leer', async () => {
    const texto = await extraerTexto(Buffer.from('no es un pdf'), 'cv.pdf', 'application/pdf');
    expect(texto).toBeNull();
  });
});
