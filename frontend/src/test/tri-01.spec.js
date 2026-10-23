// TRI-01 · RF-TRI-02: aceptar crea solicitud en Evaluación Recibida.
import { aceptarPostulacion } from '../lib/logic'

const POSTULACION_ID = '33333333-3333-4333-8333-333333333333'
const SOLICITUD_ID = '44444444-4444-4444-8444-444444444444'

describe('TRI-01 · aceptar postulación', () => {
  const p = {
    id: POSTULACION_ID,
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
    const { postulacion } = aceptarPostulacion(p, 'Valentina Paredes', '2026-09-29T00:00:00.000Z', SOLICITUD_ID)
    expect(postulacion.estado).toBe('ACEPTADA')
    expect(postulacion.decidedBy).toBe('Valentina Paredes')
  })

  it('crea solicitud con nombre y familia precargados', () => {
    const { solicitud } = aceptarPostulacion(p, 'Valentina Paredes', '2026-09-29T00:00:00.000Z', SOLICITUD_ID)
    expect(solicitud.id).toBe(SOLICITUD_ID)
    expect(solicitud.nombre).toBe('Luis Fuentes')
    expect(solicitud.familia).toBe('SUPERVISOR A')
    expect(solicitud.estado).toBe('Evaluación Recibida')
    expect(solicitud.cv).toBe('cv.pdf')
    expect(solicitud.descriptor).toBe('')
    expect(solicitud.scores).toEqual([])
  })

  it('no inventa un CV cuando falta la referencia', () => {
    const { solicitud } = aceptarPostulacion({ ...p, cvRef: null }, 'admin', '2026-10-23T12:00:00Z', SOLICITUD_ID)
    expect(solicitud.cv).toBe('')
  })
})
