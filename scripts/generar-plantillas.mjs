// Genera las plantillas de demo (sin datos reales) en plantillas/:
//   informe-<grupo>.xlsx  → informe psicolaboral
//   pauta-<grupo>.docx    → pauta de entrevista
// Uso: pnpm plantillas
import { mkdir, writeFile } from 'node:fs/promises';
import ExcelJS from 'exceljs';
import { Document, HeadingLevel, Packer, Paragraph, TextRun } from 'docx';
import { archivoInforme, archivoPauta, CELDAS_INFORME, COMPETENCIAS, GRUPOS, PREGUNTAS } from '../src/lib/plantillas.ts';

const SALIDA = new URL('../plantillas/', import.meta.url);
const INK = 'FF211F1D';
const SURFACE = 'FFF3F1ED';

const fila = (celda) => Number(celda.slice(1));

async function generarInforme(grupo) {
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet('Informe');
  ws.columns = [{ width: 26 }, { width: 18 }, { width: 70 }];

  ws.mergeCells('A1:C1');
  Object.assign(ws.getCell('A1'), { value: 'Informe psicolaboral · AquaChile' });
  ws.getCell('A1').font = { bold: true, size: 16, color: { argb: 'FFFBFAF8' } };
  ws.getCell('A1').fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: INK } };
  ws.getCell('A2').value = `Plantilla: ${GRUPOS[grupo]}`;
  ws.getCell('A2').font = { italic: true, color: { argb: 'FF716E68' } };

  const etiquetas = [
    ['candidato', 'Candidato/a'],
    ['cargo', 'Cargo'],
    ['familia', 'Familia de cargo'],
    ['reclutador', 'Reclutador'],
    ['fechaEntrevista', 'Fecha de entrevista'],
  ];
  for (const [clave, texto] of etiquetas) {
    const r = fila(CELDAS_INFORME[clave]);
    ws.getCell(`A${r}`).value = texto;
    ws.getCell(`A${r}`).font = { bold: true };
  }

  const cab = CELDAS_INFORME.primeraFilaCompetencias - 1;
  ['Competencia', 'Puntaje (1-5)', 'Evidencia (cita de la entrevista)'].forEach((t, i) => {
    const c = ws.getRow(cab).getCell(i + 1);
    c.value = t;
    c.font = { bold: true };
    c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: SURFACE } };
  });
  COMPETENCIAS.forEach((comp, i) => {
    const r = CELDAS_INFORME.primeraFilaCompetencias + i;
    ws.getCell(`A${r}`).value = comp;
    ws.getCell(`B${r}`).dataValidation = { type: 'whole', operator: 'between', formulae: [1, 5], allowBlank: true };
  });

  const secciones = [
    ['sintesis', 'Síntesis'],
    ['fortalezas', 'Fortalezas'],
    ['brechas', 'Brechas'],
    ['ajuste', 'Ajuste al cargo (Alto/Medio/Bajo)'],
    ['categoria', 'Categoría del evaluado'],
  ];
  for (const [clave, texto] of secciones) {
    const r = fila(CELDAS_INFORME[clave]);
    ws.getCell(`A${r}`).value = texto;
    ws.getCell(`A${r}`).font = { bold: true };
    ws.mergeCells(`B${r}:C${r}`);
    ws.getCell(`B${r}`).alignment = { wrapText: true, vertical: 'top' };
    ws.getRow(r).height = clave === 'ajuste' || clave === 'categoria' ? 18 : 48;
  }
  ws.getCell(CELDAS_INFORME.ajuste).dataValidation = { type: 'list', formulae: ['"Alto,Medio,Bajo"'], allowBlank: true };
  ws.getCell(CELDAS_INFORME.categoria).dataValidation = {
    type: 'list',
    formulae: ['"Recomendado,Recomendado con observaciones,No recomendado"'],
    allowBlank: true,
  };

  await writeFile(new URL(archivoInforme(grupo), SALIDA), Buffer.from(await wb.xlsx.writeBuffer()));
}

async function generarPauta(grupo) {
  const hijos = [
    new Paragraph({ text: 'Pauta de entrevista psicolaboral', heading: HeadingLevel.TITLE }),
    new Paragraph({ children: [new TextRun({ text: GRUPOS[grupo], italics: true })] }),
    new Paragraph({ text: 'Candidato/a: ____________________   Cargo: ____________________   Fecha: __________' }),
    new Paragraph({
      text: 'Usa el formato STAR: pide la Situación, la Tarea, la Acción concreta del candidato y el Resultado. Registra citas textuales como evidencia.',
    }),
  ];
  for (const comp of COMPETENCIAS) {
    hijos.push(new Paragraph({ text: comp, heading: HeadingLevel.HEADING_2 }));
    for (const p of PREGUNTAS[grupo][comp]) hijos.push(new Paragraph({ text: p, bullet: { level: 0 } }));
    hijos.push(new Paragraph({ text: 'Notas y evidencia: ______________________________________________' }));
  }
  const doc = new Document({ creator: 'AquaChile Reclutamiento', title: 'Pauta de entrevista', sections: [{ children: hijos }] });
  await writeFile(new URL(archivoPauta(grupo), SALIDA), await Packer.toBuffer(doc));
}

await mkdir(SALIDA, { recursive: true });
for (const grupo of Object.keys(GRUPOS)) {
  await generarInforme(grupo);
  await generarPauta(grupo);
  console.log(`✓ ${archivoInforme(grupo)}  ✓ ${archivoPauta(grupo)}`);
}
