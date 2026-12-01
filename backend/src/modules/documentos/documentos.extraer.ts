// Extrae texto de los formatos que acepta la carpeta. Si el archivo no se
// puede leer, se guarda igual y el asistente recibe al menos su metadata.
import ExcelJS from 'exceljs';
import * as mammoth from 'mammoth';
import { extractText } from 'unpdf';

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

    if (ext === '.xlsx' || mime.includes('spreadsheetml')) {
      // ExcelJS ya es dependencia de la generación de informes y evita el
      // parser de xlsx sobre archivos subidos por usuarios.
      const libro = new ExcelJS.Workbook();
      await libro.xlsx.load(contenido as unknown as Parameters<typeof libro.xlsx.load>[0]);
      const partes: string[] = [];
      libro.eachSheet((hoja) => {
        const filas: string[] = [];
        hoja.eachRow((fila) => {
          const valores = (fila.values as unknown[]).slice(1)
            .map((valor) => (valor == null ? '' : String(valor)));
          filas.push(valores.join(','));
        });
        partes.push(`## ${hoja.name}\n${filas.join('\n')}`);
      });
      return partes.join('\n\n').trim().slice(0, MAX_TEXTO) || null;
    }

    // shortcut: .xls binario antiguo se guarda pero no se extrae; usar .xlsx.
    if (ext === '.xls' || mime === 'application/vnd.ms-excel') return null;
  } catch (error) {
    console.warn(`No se pudo extraer texto de ${nombre}:`, error instanceof Error ? error.message : error);
  }
  // shortcut: .doc binario antiguo se guarda pero no se extrae; usar .docx
  // cuando se necesite que el asistente lea la entrevista.
  return null;
}
