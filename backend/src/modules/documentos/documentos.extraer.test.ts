import { describe, expect, it } from 'vitest';
import * as XLSX from 'xlsx';
import { extraerTexto } from './documentos.extraer.js';

describe('extraerTexto', () => {
  it('extrae las celdas de un Excel', async () => {
    const libro = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(libro, XLSX.utils.aoa_to_sheet([['Cargo', 'Operador'], ['Experiencia', '3 años']]), 'Escalas');
    const buffer = XLSX.write(libro, { type: 'buffer', bookType: 'xlsx' }) as Buffer;

