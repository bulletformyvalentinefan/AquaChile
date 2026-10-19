// UUID · REQ-UUID-03/04: los IDs son UUID string, sin hash ni número.
import { esUuid, idDemo, nuevoId } from '../lib/ids'
import { seedPostulaciones, seedSolicitudes } from '../lib/fixtures'

describe('UUID · identidad de negocio', () => {
  it('genera UUID v4 válidos y únicos', () => {
    const first = nuevoId()
    const second = nuevoId()
    expect(esUuid(first)).toBeTrue()
    expect(esUuid(second)).toBeTrue()
    expect(first).not.toBe(second)
  })

  it('valida UUID y rechaza números o texto', () => {
    expect(esUuid('8f14e45f-ceea-4e7b-9d0a-2b6c1f0d3a55')).toBeTrue()
    expect(esUuid('123')).toBeFalse()
    expect(esUuid('no-es-uuid')).toBeFalse()
    expect(esUuid('')).toBeFalse()
  })

  it('los IDs de fixtures son UUID deterministas', () => {
    expect(idDemo(1)).toBe('00000000-0000-4000-8000-000000000001')
    expect(idDemo(1)).toBe(idDemo(1))
    expect(esUuid(idDemo(74))).toBeTrue()
  })

  it('todos los fixtures usan UUID en sus IDs', () => {
    expect(seedSolicitudes().every((solicitud) => esUuid(solicitud.id))).toBeTrue()
    expect(seedPostulaciones().every((postulacion) => esUuid(postulacion.id))).toBeTrue()
  })
})
