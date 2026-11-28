import { describe, expect, it } from 'vitest';
import { validarEvidencias, type DatosInforme } from './m365.service.js';

const VTT = 'WEBVTT\n\n00:00:01.000 --> 00:00:05.000\n<v Entrevistador>Hola\n\n00:00:10.000 --> 00:00:15.000\n<v Candidato>Respuesta\n';

describe('validación de citas del informe IA', () => {
  it('conserva las citas que existen en el VTT', () => {
    const datos: DatosInforme = {
      fortalezas: [{ texto: 'Trabajo en equipo', cita: '00:00:10 --> 00:00:15' }],
      brechas: [{ texto: 'Sin evidencia de presupuesto', cita: '00:00:10' }],
      competencias: [],
      preguntas: [{ pregunta: '¿Experiencia?', respuesta: 'Sí', cita: '00:00:01' }],
      evidencia_insuficiente: [],
    };
    validarEvidencias(datos, VTT);
    expect(datos.fortalezas).toHaveLength(1);
    expect(datos.brechas).toHaveLength(1);
    expect(datos.preguntas).toHaveLength(1);
    expect(datos.evidencia_insuficiente).toEqual([]);
  });

  it('descarta las citas inventadas y las registra como evidencia insuficiente', () => {
    const datos: DatosInforme = {
      fortalezas: [{ texto: 'Fortaleza inventada', cita: '00:09:59 --> 00:10:10' }],
      brechas: [{ texto: 'Brecha sin cita', cita: '99:99:99' }],
      competencias: [{ nombre: 'Liderazgo', evidencia: 'Sin respaldo', cita: '' }],
      preguntas: [{ pregunta: '¿Planificación?', respuesta: 'Con indicadores', cita: '00:12:00' }],
      evidencia_insuficiente: ['Falta presupuesto'],
    };
    validarEvidencias(datos, VTT);
    expect(datos.fortalezas).toEqual([]);
    expect(datos.brechas).toEqual([]);
    expect(datos.competencias).toEqual([]);
    expect(datos.preguntas).toEqual([]);
    expect(datos.evidencia_insuficiente).toContain('Falta presupuesto');
    expect(datos.evidencia_insuficiente?.some((e) => e.includes('Fortaleza inventada'))).toBe(true);
    expect(datos.evidencia_insuficiente?.some((e) => e.includes('Liderazgo'))).toBe(true);
  });
});
