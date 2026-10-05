// SEG-03 · Roles: jefatura solo lectura, evaluador aprueba, público sin acceso.
import { canEdit, canApprove } from '../lib/logic'

describe('SEG-03 · permisos por rol', () => {
  it('jefatura no edita ni aprueba', () => {
    expect(canEdit('jefatura')).toBeFalse()
    expect(canApprove('jefatura')).toBeFalse()
  })

  it('analista edita pero no aprueba', () => {
    expect(canEdit('analista')).toBeTrue()
    expect(canApprove('analista')).toBeFalse()
  })

  it('evaluador edita y aprueba', () => {
    expect(canEdit('evaluador')).toBeTrue()
    expect(canApprove('evaluador')).toBeTrue()
  })

  it('admin puede editar y aprobar en demo', () => {
    expect(canEdit('admin')).toBeTrue()
    expect(canApprove('admin')).toBeTrue()
  })
})
