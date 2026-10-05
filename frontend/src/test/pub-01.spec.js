// PUB-01 · RF-PUB-01: Postular rechaza archivo no-pdf o mayor a 5MB.
import { validarArchivoCV, validarPostulacion, MAX_CV_BYTES } from '../lib/logic'

describe('PUB-01 · validación de postulación pública', () => {
  it('acepta un PDF dentro del límite', () => {
    expect(validarArchivoCV('cv.pdf', 1024, 'application/pdf')).toBeNull()
  })

  it('rechaza extensión no permitida', () => {
    expect(validarArchivoCV('cv.exe', 1024, 'application/octet-stream')).toContain('PDF')
  })

  it('rechaza archivo mayor a 5MB', () => {
    expect(validarArchivoCV('cv.pdf', MAX_CV_BYTES + 1, 'application/pdf')).toContain('5MB')
  })

  it('validarPostulacion acumula errores de campos y archivo', () => {
    const errores = validarPostulacion({
      nombre: 'ab',
      correo: 'no-es-correo',
      familia: '',
      consentimiento: false,
      archivoError: 'El CV supera el máximo de 5MB.',
    })
    expect(errores.length).toBe(5)
    expect(errores).toContain('Consentimiento obligatorio.')
  })

  it('validarPostulacion pasa con datos correctos', () => {
    expect(
      validarPostulacion({ nombre: 'Camila Rojas', correo: 'camila@demo.cl', familia: 'OPERATIVO', consentimiento: true, archivoError: null }),
    ).toEqual([])
  })
})
