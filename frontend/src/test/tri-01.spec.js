// TRI-01 · RF-TRI-02: aceptar crea solicitud en Evaluación Recibida.
import { aceptarPostulacion } from '../lib/logic'

describe('TRI-01 · aceptar postulación', () => {
  const p = {
    id: 5,
    nombreCompleto: 'Luis Fuentes',
    correoHash: 'h',
    cargoInteres: 'SUPERVISOR A',
    familiaCargo: 'SUPERVISOR A',
    cvRef: 'cv.pdf',
    estado: 'PENDIENTE',
    motivoRechazo: '',
    ipHash: 'ip',
    createdAt: '2026-09-20T00:00:00.000Z',
    expiresAt: '2026-10-05T00:00:00.000Z',
    decidedBy: '',
    decidedAt: '',
  }

  it('cambia a ACEPTADA y registra actor', () => {
    const { postulacion } = aceptarPostulacion(p, 'Valentina Paredes', '2026-09-29T00:00:00.000Z', 2001)
    expect(postulacion.estado).toBe('ACEPTADA')
    expect(postulacion.decidedBy).toBe('Valentina Paredes')
  })

  it('crea solicitud con nombre y familia precargados', () => {
    const { solicitudParcial } = aceptarPostulacion(p, 'Valentina Paredes', '2026-09-29T00:00:00.000Z', 2001)
    expect(solicitudParcial.id).toBe(2001)
    expect(solicitudParcial.nombre).toBe('Luis Fuentes')
    expect(solicitudParcial.familia).toBe('SUPERVISOR A')
  })
})
