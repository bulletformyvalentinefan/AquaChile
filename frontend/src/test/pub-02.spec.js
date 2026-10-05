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
})
