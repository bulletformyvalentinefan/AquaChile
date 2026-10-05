// SEG-01 · RF-SEG-01: mover en Planner cambia estado y setea fecha de envío.
import { moverEstado } from '../lib/logic'

describe('SEG-01 · planner', () => {
  it('mover a Informe enviado marca cierre', () => {
    const r = moverEstado('Entrevista Realizada', 'Informe enviado')
    expect(r.estado).toBe('Informe enviado')
    expect(r.cierraInforme).toBeTrue()
  })

  it('mover a otra columna no marca cierre', () => {
    const r = moverEstado('Evaluación Recibida', 'Entrevista Agendada')
    expect(r.estado).toBe('Entrevista Agendada')
    expect(r.cierraInforme).toBeFalse()
  })

  it('quedarse en la misma columna no re-cierra', () => {
    expect(moverEstado('Informe enviado', 'Informe enviado').cierraInforme).toBeFalse()
  })
})
