import {
  validarArchivoCV, MAX_CV_BYTES, validarSolicitud12, carpetaDestino,
  filtrarSolicitudes, puedeAprobar, canEdit, canApprove, registrarIntento,
} from '../lib/logic'
import { iniciales, avatarColor, hoyCL } from '../lib/ui'

describe('Reglas · límites y combinaciones', () => {
  for (const [nombre, mime] of [
    ['cv.PDF', 'application/pdf'], ['cv.doc', 'application/msword'],
    ['cv.docx', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'],
    ['cv.pdf', ''],
  ]) {
    it(`acepta ${nombre} en el límite de 5 MB (mime=${mime || 'vacío'})`, () => {
      expect(validarArchivoCV(nombre, MAX_CV_BYTES, mime)).toBeNull()
    })
  }
  it('rechaza un MIME no permitido aunque la extensión sea PDF', () => {
    expect(validarArchivoCV('cv.pdf', 1, 'application/x-executable')).toContain('Tipo')
  })
  for (const bytes of [0, -1]) {
    it(`rechaza un tamaño de ${bytes}`, () => {
      expect(validarArchivoCV('cv.pdf', bytes, 'application/pdf')).toContain('vacío')
    })
  }
  it('exige descriptor y permite solicitudes válidas internas y externas', () => {
    expect(validarSolicitud12({ origen: 'EXTERNO', referido: 'NO', cv: 'a', descriptor: '' })).toContain('Descriptor')
    for (const origen of ['INTERNO', 'EXTERNO']) {
      expect(validarSolicitud12({ origen, referido: 'NO', cv: 'a', descriptor: 'b' })).toBeNull()
    }
    expect(carpetaDestino('Ana', 'octubre', '', '')).toBe('Reclutamiento / Ana / octubre / Nombre - Cargo')
  })
  it('el administrador necesita categoría y el público no tiene permisos', () => {
    expect(puedeAprobar('admin', 'Recomendado').ok).toBeTrue()
    expect(puedeAprobar('admin', '').ok).toBeFalse()
    expect(canEdit('publico')).toBeFalse()
    expect(canApprove('publico')).toBeFalse()
  })
  it('al cumplirse una hora exacta un intento deja de contar sin mutar la entrada', () => {
    const anteriores = Object.freeze([0, 3_599_999])
    expect(registrarIntento(anteriores, 3_600_000)).toEqual({
      permitido: true, bloqueo24h: false, intentos: [3_599_999, 3_600_000], bloqueadoHasta: 0,
    })
  })

  const lista = Object.freeze([
    Object.freeze({ nombre: 'Persona Uno', cargo: 'Operario', reclutador: 'Ana', familia: 'A', estado: 'Recibida', categoria: '' }),
    Object.freeze({ nombre: 'Persona Dos', cargo: 'Técnico', reclutador: 'Luis', familia: 'B', estado: 'Enviada', categoria: 'Recomendado' }),
  ])
  const sinFiltros = { q: '', familia: '', estado: '', reclutador: '', categoria: '' }
  for (const [campo, valor] of [['q', '  TÉCNICO '], ['familia', 'B'], ['estado', 'Enviada'], ['reclutador', 'Luis'], ['categoria', 'Recomendado']]) {
    it(`filtra por ${campo} sin modificar la lista`, () => {
      expect(filtrarSolicitudes(lista, { ...sinFiltros, [campo]: valor })).toEqual([lista[1]])
    })
  }
  it('combina todos los filtros y rechaza coincidencias parciales', () => {
    const filtros = { q: 'persona', familia: 'B', estado: 'Enviada', reclutador: 'Luis', categoria: 'Recomendado' }
    expect(filtrarSolicitudes(lista, filtros)).toEqual([lista[1]])
    expect(filtrarSolicitudes(lista, { ...filtros, familia: 'A' })).toEqual([])
    expect(filtrarSolicitudes(lista, { ...sinFiltros, categoria: '__empty' })).toEqual([lista[0]])
    expect(filtrarSolicitudes([], sinFiltros)).toEqual([])
  })
})

describe('Presentación · nombres y reloj', () => {
  it('normaliza acentos, espacios y nombres vacíos', () => {
    expect(iniciales('  Ángela   Ñúñez Pérez ')).toBe('AN')
    expect(iniciales('')).toBe('')
    expect(iniciales('Ana')).toBe('A')
    expect(avatarColor('Ana')).toMatch(/^#[0-9A-Fa-f]{6}$/)
    expect(avatarColor('Ana')).toBe(avatarColor('Ana'))
    expect(avatarColor('')).toBe('#211F1D')
  })
  it('formatea la fecha local chilena con un reloj controlado', () => {
    jasmine.clock().install()
    try {
      const ahora = new Date(2026, 9, 16, 12)
      jasmine.clock().mockDate(ahora)
      expect(hoyCL()).toBe(ahora.toLocaleDateString('es-CL'))
    } finally {
      jasmine.clock().uninstall()
    }
  })
})
