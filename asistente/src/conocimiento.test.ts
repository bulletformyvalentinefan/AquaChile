import { describe, expect, it } from 'vitest';
import { seleccionarConocimiento } from './conocimiento.js';

describe('conocimiento público', () => {
  it('no promete una carga de archivos que el formulario no tiene', () => {
    const texto = seleccionarConocimiento('¿Cómo postulo?');

    expect(texto).toContain('enlace a tu CV');
    expect(texto).not.toContain('PDF o DOC');
    expect(texto).not.toContain('5 MB');
  });
});
