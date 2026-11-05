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
    }

    if (ext === '.docx' || mime === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document') {
      const { value } = await mammoth.extractRawText({ buffer: contenido });
      return value.trim().slice(0, MAX_TEXTO) || null;
    }

    if (ext === '.xlsx' || ext === '.xls' || mime.includes('spreadsheetml') || mime === 'application/vnd.ms-excel') {
      const libro = XLSX.read(contenido, { type: 'buffer' });
      const texto = libro.SheetNames.map((hoja) => `## ${hoja}\n${XLSX.utils.sheet_to_csv(libro.Sheets[hoja])}`).join('\n\n');
      return texto.trim().slice(0, MAX_TEXTO) || null;
    }
  } catch (error) {
    console.warn(`No se pudo extraer texto de ${nombre}:`, error instanceof Error ? error.message : error);
  }
  // shortcut: .doc binario antiguo se guarda pero no se extrae; usar .docx
  // cuando se necesite que el asistente lea la entrevista.
  return null;
}
