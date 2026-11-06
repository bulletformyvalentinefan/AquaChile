// Render mínimo de Markdown para las respuestas de Salmi: negritas, cursivas,
// código, títulos y listas. Sin dependencias ni HTML crudo.
import { Fragment, type ReactNode } from 'react';

function enLinea(texto: string): ReactNode[] {
  const partes = texto.split(/(\*\*[^*]+\*\*|\*[^*\n]+\*|`[^`]+`)/g).filter(Boolean);
  return partes.map((parte, i) => {
    if (parte.startsWith('**') && parte.endsWith('**') && parte.length > 4) {
      return <strong key={i} className="font-semibold">{parte.slice(2, -2)}</strong>;
    }
    if (parte.startsWith('`') && parte.endsWith('`') && parte.length > 2) {
      return <code key={i} className="rounded bg-surface px-1 py-0.5 text-[12px]">{parte.slice(1, -1)}</code>;
    }
    if (parte.startsWith('*') && parte.endsWith('*') && parte.length > 2) {
      return <em key={i}>{parte.slice(1, -1)}</em>;
    }
    return <Fragment key={i}>{parte}</Fragment>;
  });
}

const VINETA = /^[-*•]\s+(.*)$/;
const NUMERADA = /^\d+[.)]\s+(.*)$/;
const TITULO = /^#{1,4}\s+(.*)$/;

export function Markdown({ texto }: { texto: string }) {
  const lineas = texto.replace(/\r\n?/g, '\n').split('\n');
  const bloques: ReactNode[] = [];
  let parrafo: string[] = [];
  let i = 0;

  const cerrarParrafo = () => {
    if (!parrafo.length) return;
    bloques.push(<p key={bloques.length}>{enLinea(parrafo.join(' '))}</p>);
    parrafo = [];
  };

  while (i < lineas.length) {
    const linea = lineas[i].trim();
    if (!linea) {
      cerrarParrafo();
      i += 1;
      continue;
    }

    const titulo = linea.match(TITULO);
    if (titulo) {
      cerrarParrafo();
      bloques.push(<p key={bloques.length} className="font-semibold text-ink">{enLinea(titulo[1])}</p>);
      i += 1;
      continue;
    }

    if (VINETA.test(linea)) {
      cerrarParrafo();
      const items: ReactNode[] = [];
      while (i < lineas.length) {
        const item = lineas[i].trim().match(VINETA);
        if (!item) break;
        items.push(<li key={i}>{enLinea(item[1])}</li>);
        i += 1;
      }
      bloques.push(<ul key={bloques.length} className="list-disc space-y-0.5 pl-4">{items}</ul>);
      continue;
    }

    if (NUMERADA.test(linea)) {
      cerrarParrafo();
      const items: ReactNode[] = [];
      while (i < lineas.length) {
        const item = lineas[i].trim().match(NUMERADA);
        if (!item) break;
        items.push(<li key={i}>{enLinea(item[1])}</li>);
        i += 1;
      }
      bloques.push(<ol key={bloques.length} className="list-decimal space-y-0.5 pl-5">{items}</ol>);
      continue;
    }

    parrafo.push(linea);
    i += 1;
  }

  cerrarParrafo();
  return <div className="space-y-1.5">{bloques}</div>;
}

// Texto sin marcas de Markdown, para vistas previas de una línea.
export function textoPlano(texto: string): string {
  return texto
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/\*([^*\n]+)\*/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/^#{1,4}\s+/gm, '')
    .replace(/^[-*•]\s+/gm, '')
    .replace(/\s+/g, ' ')
    .trim();
}
