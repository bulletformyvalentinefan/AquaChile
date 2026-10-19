// Reglas puras del flujo: Planner, CSV seguro, fechas e informe.
import {
  aInputLocal, celdaCSV, desdeInputLocal, evaluacionVacia, fechaHoraLegible, generarCSV, mesLegible, puedeMover,
} from '../lib/logic'

describe('Planner · matriz de transiciones por rol (espejo del servidor)', () => {
  it('permite solo el paso siguiente a los roles autorizados', () => {
    expect(puedeMover('analista', 'Evaluación Recibida', 'Entrevista Agendada').ok).toBeTrue()
    expect(puedeMover('evaluador', 'Entrevista Agendada', 'Entrevista Realizada').ok).toBeTrue()
    expect(puedeMover('admin', 'Entrevista Agendada', 'Entrevista Realizada').ok).toBeTrue()
  })

  it('jefatura no mueve tarjetas y el analista no marca la entrevista realizada', () => {
    expect(puedeMover('jefatura', 'Evaluación Recibida', 'Entrevista Agendada').error).toContain('rol')
    expect(puedeMover('analista', 'Entrevista Agendada', 'Entrevista Realizada').ok).toBeFalse()
  })

  it('no se salta pasos, no retrocede y el informe solo se envía aprobando', () => {
    expect(puedeMover('admin', 'Evaluación Recibida', 'Entrevista Realizada').error).toContain('un paso')
    expect(puedeMover('admin', 'Entrevista Realizada', 'Entrevista Agendada').ok).toBeFalse()
    expect(puedeMover('admin', 'Entrevista Realizada', 'Informe enviado').error).toContain('aprobarlo')
    expect(puedeMover('admin', 'Informe enviado', 'Informe enviado')).toEqual({ ok: false })
  })
})

describe('CSV · escape y anti-inyección de fórmulas', () => {
  it('prefija celdas que Excel interpretaría como fórmula', () => {
    for (const peligrosa of ['=1+1', '+56', '-2', '@SUMA(A1)', '\tx', '\rx']) {
      expect(celdaCSV(peligrosa).replace(/^"/, '').startsWith("'")).withContext(peligrosa).toBeTrue()
    }
    expect(celdaCSV('normal')).toBe('normal')
    expect(celdaCSV('')).toBe('')
    expect(celdaCSV(undefined)).toBe('')
  })

  it('entrecomilla separadores, comillas y saltos de línea', () => {
    expect(celdaCSV('a;b')).toBe('"a;b"')
    expect(celdaCSV('dice "hola"')).toBe('"dice ""hola"""')
    expect(celdaCSV('línea\nnueva')).toBe('"línea\nnueva"')
  })

  it('genera el archivo con BOM, ; y CRLF', () => {
    expect(generarCSV([['ID', 'Nombre'], ['1', '=MAL()']])).toBe("﻿ID;Nombre\r\n1;'=MAL()")
  })
})

describe('Fechas · presentación y datetime-local', () => {
  it('mesLegible traduce AAAA-MM y tolera valores raros', () => {
    expect(mesLegible('2026-10')).toBe('octubre 2026')
    expect(mesLegible('2026-01-19')).toBe('enero 2026')
    expect(mesLegible('2026-13')).toBe('2026-13')
    expect(mesLegible('')).toBe('')
    expect(mesLegible(undefined)).toBe('')
  })

  it('ida y vuelta entre ISO y datetime-local conserva el instante', () => {
    const iso = '2026-10-20T15:30:00.000Z'
    expect(desdeInputLocal(aInputLocal(iso))).toBe(iso)
    expect(aInputLocal('')).toBe('')
    expect(aInputLocal('no-fecha')).toBe('')
    expect(desdeInputLocal('')).toBe('')
    expect(desdeInputLocal('basura')).toBe('')
  })

  it('fechaHoraLegible no inventa fechas', () => {
    expect(fechaHoraLegible('')).toBe('')
    expect(fechaHoraLegible('texto')).toBe('texto')
    expect(fechaHoraLegible('2026-10-20T15:30:00Z')).toMatch(/2026|26/)
  })
})

describe('Informe · borrador vacío', () => {
  it('crea una competencia por elemento del catálogo en 3 y sin categoría', () => {
    const vacia = evaluacionVacia(['A', 'B'])
    expect(vacia.competencias).toEqual([{ competencia: 'A', puntaje: 3 }, { competencia: 'B', puntaje: 3 }])
    expect(vacia.categoria).toBe('')
    expect(vacia.estado).toBe('borrador')
    expect(vacia.updatedAt).toBe('')
  })
})
