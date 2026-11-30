import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Markdown, textoPlano } from './Markdown';

describe('Markdown', () => {
  it('renderiza títulos, listas, negritas, cursivas y código', () => {
    const { container } = render(
      <Markdown texto={'## Resumen\r\n\r\n**Fuerte** y *suave* con `código`.\r\n\r\n- uno\r\n- dos\r\n\r\n1. primero\r\n2) segundo'} />,
    );
    expect(screen.getByText('Resumen')).toHaveClass('font-semibold');
    expect(screen.getByText('Fuerte').tagName).toBe('STRONG');
    expect(screen.getByText('suave').tagName).toBe('EM');
    expect(screen.getByText('código').tagName).toBe('CODE');
    expect(container.querySelectorAll('ul li')).toHaveLength(2);
    expect(container.querySelectorAll('ol li')).toHaveLength(2);
  });

  it('separa párrafos y tolera líneas vacías', () => {
    render(<Markdown texto={'Primer párrafo\ncon dos líneas.\n\nSegundo.'} />);
    expect(screen.getByText('Primer párrafo con dos líneas.')).toBeInTheDocument();
    expect(screen.getByText('Segundo.')).toBeInTheDocument();
  });

  it('convierte a texto plano para la vista previa', () => {
    expect(textoPlano('## Título\n**Negrita** y `código`\n- viñeta')).toBe('Título Negrita y código viñeta');
  });
});
