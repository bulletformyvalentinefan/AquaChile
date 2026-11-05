// Extrae texto de los formatos que acepta la carpeta. Si el archivo no se
// puede leer, se guarda igual y el asistente recibe al menos su metadata.
import * as mammoth from 'mammoth';
import { extractText } from 'unpdf';
import * as XLSX from 'xlsx';

const MAX_TEXTO = 20000;

function extension(nombre: string): string {
  const i = nombre.lastIndexOf('.');
  return i >= 0 ? nombre.slice(i).toLowerCase() : '';
}

export async function extraerTexto(contenido: Buffer, nombre: string, mime: string): Promise<string | null> {
  const ext = extension(nombre);
  try {
    if (ext === '.pdf' || mime === 'application/pdf') {
      const { text } = await extractText(new Uint8Array(contenido), { mergePages: true });
      return text.trim().slice(0, MAX_TEXTO) || null;
