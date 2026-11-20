import { describe, expect, it } from 'vitest';
import { seleccionarConocimiento } from './conocimiento.js';

describe('seleccionarConocimiento', () => {
  it('lista los cargos publicados cuando preguntan por vacantes', () => {
    const contexto = seleccionarConocimiento('¿Qué cargos hay?');
    expect(contexto).toContain('Técnico Mantenimiento Proceso');
    expect(contexto).toContain('Programa de Prácticas 2026');
    expect(seleccionarConocimiento('¿Hay trabajo?')).toContain('Técnico Mantenimiento Proceso');
  });

  it('describe la empresa y sus áreas', () => {
    const empresa = seleccionarConocimiento('¿De qué trata la empresa?');
    expect(empresa).toContain('productora de salmones');
    expect(seleccionarConocimiento('¿Cuáles son las áreas de trabajo?')).toContain('Planta de Alimentos');
  });

  it('responde por prácticas y postulación espontánea', () => {
    expect(seleccionarConocimiento('¿Hacen prácticas?')).toContain('Programa de Prácticas 2026');
    expect(seleccionarConocimiento('Quiero dejar una postulación espontánea')).toContain('/postular');
  });
});
