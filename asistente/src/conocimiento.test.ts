import { describe, expect, it } from 'vitest';
import { seleccionarConocimiento } from './conocimiento.js';

describe('conocimiento público', () => {
  it('no promete una carga de archivos que el formulario no tiene', () => {
    const texto = seleccionarConocimiento('¿Cómo postulo?');

    expect(texto).toContain('enlace a tu CV');
    expect(texto).not.toContain('PDF o DOC');
    expect(texto).not.toContain('5 MB');
  });

  it('responde las vacantes con el portal y sin una lista duplicada', () => {
    const texto = seleccionarConocimiento('¿Qué vacantes hay?');

    expect(texto).toContain('https://trabajos.aquachile.com');
    expect(texto).not.toContain('Técnico Mantenimiento Proceso');
  });
});
