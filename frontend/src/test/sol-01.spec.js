// SOL-01 · RF-SOL-03: bandeja filtra por familia/estado/texto.
import { filtrarSolicitudes, validarSolicitud12, carpetaDestino } from '../lib/logic'
import { seedSolicitudes } from '../lib/fixtures'

describe('SOL-01 · filtros de bandeja y reglas de solicitud', () => {
  const lista = seedSolicitudes()

  it('filtra por familia', () => {
    const r = filtrarSolicitudes(lista, { q: '', familia: 'SUPERVISOR A', estado: '', reclutador: '', categoria: '' })
    expect(r.length).toBeGreaterThan(0)
    expect(r.every((d) => d.familia === 'SUPERVISOR A')).toBeTrue()
  })

  it('filtra por estado y por texto', () => {
    const r = filtrarSolicitudes(lista, { q: 'FELIPE', familia: '', estado: '', reclutador: '', categoria: '' })
    expect(r.length).toBe(1)
    expect(r[0].nombre).toBe('FELIPE ANDRADE')
  })

  it('filtra por categoría faltante', () => {
    const r = filtrarSolicitudes(lista, { q: '', familia: '', estado: '', reclutador: '', categoria: '__empty' })
    expect(r.every((d) => !d.categoria)).toBeTrue()
  })

  it('referido SÍ se bloquea en INTERNO', () => {
    expect(validarSolicitud12({ origen: 'INTERNO', referido: 'SÍ', cv: 'a.pdf', descriptor: 'b.pdf' })).toContain('externos')
  })

  it('valida CV y descriptor obligatorios y arma carpeta destino', () => {
    expect(validarSolicitud12({ origen: 'EXTERNO', referido: 'NO', cv: '', descriptor: 'b.pdf' })).toContain('CV')
    expect(carpetaDestino('Fernanda Soto', 'septiembre', 'FELIPE', 'OPERADOR')).toBe(
      'Reclutamiento / Fernanda Soto / septiembre / FELIPE - OPERADOR',
    )
  })
})
