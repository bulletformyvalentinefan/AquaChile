// PUB-02 · RF-PUB-02: rate-limit y bloqueo tras 10 intentos.
import { registrarIntento } from '../lib/logic'

describe('PUB-02 · anti-abuso', () => {
  const AHORA = 1_000_000_000_000

  it('permite los primeros 5 envíos por hora', () => {
    let intentos = []
    for (let i = 0; i < 5; i++) {
      const r = registrarIntento(intentos, AHORA + i)
      expect(r.permitido).toBeTrue()
      intentos = r.intentos
    }
    expect(intentos.length).toBe(5)
  })

  it('bloquea el sexto intento dentro de la hora', () => {
    const intentos = [AHORA, AHORA + 1, AHORA + 2, AHORA + 3, AHORA + 4]
    const r = registrarIntento(intentos, AHORA + 5)
    expect(r.permitido).toBeFalse()
    expect(r.bloqueo24h).toBeFalse()
  })

  it('bloquea 24h tras 10 intentos', () => {
    const intentos = Array.from({ length: 10 }, (_, i) => AHORA + i)
    const r = registrarIntento(intentos, AHORA + 10)
    expect(r.permitido).toBeFalse()
    expect(r.bloqueo24h).toBeTrue()
  })

  it('la ventana caduca: intentos viejos no cuentan', () => {
    const viejos = Array.from({ length: 10 }, () => AHORA - 4_000_000)
    const r = registrarIntento(viejos, AHORA)
    expect(r.permitido).toBeTrue()
  })

  it('cuenta rechazos, bloquea al decimo intento y conserva 24h aunque pase la ventana', () => {
    let current = { intentos: [], bloqueadoHasta: 0 }
    for (let i = 0; i < 10; i++) current = registrarIntento(current.intentos, AHORA + i, current.bloqueadoHasta)
    expect(current.bloqueo24h).toBeTrue()
    expect(current.intentos.length).toBe(10)
    const until = current.bloqueadoHasta
    const oneHour = registrarIntento(current.intentos, AHORA + 3_600_000, until)
    expect(oneHour.permitido).toBeFalse()
    expect(oneHour.bloqueadoHasta).toBe(until)
    expect(registrarIntento(current.intentos, until - 1, until).bloqueo24h).toBeTrue()
    expect(registrarIntento(current.intentos, until, until)).toEqual({ permitido: true, bloqueo24h: false, intentos: [until], bloqueadoHasta: 0 })
  })
})
