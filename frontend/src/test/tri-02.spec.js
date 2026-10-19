// TRI-02 · RF-TRI-03: rechazar exige motivo.
import { rechazarPostulacion } from '../lib/logic'

const p = {
  id: '77777777-7777-4777-8777-777777777777',
  nombreCompleto: 'Sara Molina',
  correoHash: 'h',
  cargoInteres: 'OPERARIO',
  familiaCargo: 'OPERATIVO',
  cvRef: 'cv.pdf',
  estado: 'PENDIENTE',
  motivoRechazo: '',
  ipHash: 'ip',
  createdAt: '2026-09-18T00:00:00.000Z',
  expiresAt: '2026-10-03T00:00:00.000Z',
  decidedBy: '',
  decidedAt: '',
}

describe('TRI-02 · rechazar postulación', () => {
  it('sin motivo devuelve error y no cambia estado', () => {
    const r = rechazarPostulacion(p, '', 'Valentina Paredes', '2026-09-29T00:00:00.000Z')
    expect(r.ok).toBeFalse()
    expect(r.error).toContain('Motivo')
    expect(r.postulacion).toBeUndefined()
  })

  it('con motivo cambia a RECHAZADA y guarda el motivo', () => {
    const r = rechazarPostulacion(p, 'Perfil no calza con cargo', 'Valentina Paredes', '2026-09-29T00:00:00.000Z')
    expect(r.ok).toBeTrue()
    expect(r.postulacion.estado).toBe('RECHAZADA')
    expect(r.postulacion.motivoRechazo).toBe('Perfil no calza con cargo')
  })
})
