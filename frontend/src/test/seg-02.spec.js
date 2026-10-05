// SEG-02 · RF-SEG-04: detalle exige categoría antes de aprobar.
import { puedeAprobar } from '../lib/logic'

describe('SEG-02 · aprobar y enviar', () => {
  it('evaluador sin categoría queda bloqueado', () => {
    const r = puedeAprobar('evaluador', '')
    expect(r.ok).toBeFalse()
    expect(r.error).toContain('categoría')
  })

  it('evaluador con categoría puede aprobar', () => {
    expect(puedeAprobar('evaluador', 'Recomendado').ok).toBeTrue()
  })

  it('jefatura no puede aprobar aunque haya categoría', () => {
    expect(puedeAprobar('jefatura', 'Recomendado').ok).toBeFalse()
  })

  it('analista no puede aprobar', () => {
    expect(puedeAprobar('analista', 'Recomendado').ok).toBeFalse()
  })
})
