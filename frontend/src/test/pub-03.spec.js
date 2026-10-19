// PUB-03 · RF-PUB-03: TTL 15 días expira PENDIENTE y anonimiza (reloj mockeado).
import { transicionTTL, crearExpiracion } from '../lib/logic'

function postulacion(overrides = {}) {
  return {
    id: '66666666-6666-4666-8666-666666666666',
    nombreCompleto: 'Camila Rojas',
    correoHash: 'hash',
    cargoInteres: 'OPERARIO',
    familiaCargo: 'OPERATIVO',
    cvRef: 'CV_camila.pdf',
    estado: 'PENDIENTE',
    motivoRechazo: '',
    ipHash: 'ip',
    createdAt: '2026-09-01T00:00:00.000Z',
    expiresAt: '2026-09-16T00:00:00.000Z',
    decidedBy: '',
    decidedAt: '',
    ...overrides,
  }
}

describe('PUB-03 · TTL y anonimización', () => {
  beforeEach(() => {
    jasmine.clock().install()
    jasmine.clock().mockDate(new Date('2026-09-01T00:00:00.000Z'))
  })
  afterEach(() => jasmine.clock().uninstall())

  it('crearExpiracion suma 15 días en UTC', () => {
    expect(crearExpiracion('2026-09-01T00:00:00.000Z')).toBe('2026-09-16T00:00:00.000Z')
  })

  it('no expira antes del vencimiento', () => {
    const p = postulacion()
    expect(transicionTTL(p, '2026-09-10T00:00:00.000Z').estado).toBe('PENDIENTE')
  })

  it('expira y anonimiza al superar 15 días', () => {
    const p = transicionTTL(postulacion(), '2026-09-20T00:00:00.000Z')
    expect(p.estado).toBe('EXPIRADA')
    expect(p.nombreCompleto).toContain('***')
    expect(p.cvRef).toBeNull()
  })

  it('no toca postulaciones ya decididas', () => {
    const p = transicionTTL(postulacion({ estado: 'ACEPTADA' }), '2026-10-30T00:00:00.000Z')
    expect(p.estado).toBe('ACEPTADA')
  })
})
