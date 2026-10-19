// DEV-01 · autorización visual de rutas y redirecciones seguras.
import { destinoTrasLogin, PERMISOS_POR_ROL, permisosDeRuta, puede, puedeAlguno, puedeEntrar, ROLES, usuarioDemo } from '../lib/permisos'

describe('Permisos · rutas internas por rol', () => {
  it('sin sesión no se entra a ninguna ruta interna', () => {
    for (const ruta of ['/', '/bandeja', '/triaje', '/admin', '/no-existe']) {
      expect(puedeEntrar(null, ruta)).withContext(ruta).toBeFalse()
    }
    expect(puede(null, 'metricas:ver')).toBeFalse()
    expect(puedeAlguno(null, [])).toBeFalse()
  })

  it('cada rol ve solo sus apartados', () => {
    const [analista, evaluador, jefatura, admin] = ROLES.map(usuarioDemo)
    expect(puedeEntrar(analista, '/triaje')).toBeTrue()
    expect(puedeEntrar(analista, '/admin')).toBeFalse()
    expect(puedeEntrar(evaluador, '/triaje')).toBeFalse()
    expect(puedeEntrar(evaluador, '/solicitud/nueva')).toBeFalse()
    expect(puedeEntrar(evaluador, '/metricas')).toBeFalse()
    expect(puedeEntrar(jefatura, '/admin')).toBeTrue()
    expect(puedeEntrar(jefatura, '/solicitud/nueva')).toBeFalse()
    for (const ruta of ['/', '/solicitud/nueva', '/bandeja', '/triaje', '/planner', '/archivos', '/metricas', '/admin']) {
      expect(puedeEntrar(admin, ruta)).withContext(ruta).toBeTrue()
    }
  })

  it('una ruta desconocida no exige permisos (muestra 404 dentro de la sesión)', () => {
    expect(permisosDeRuta('/otra')).toBeNull()
    expect(puedeEntrar(usuarioDemo('evaluador'), '/otra')).toBeTrue()
  })

  it('la matriz demo es espejo de la del servidor: jefatura solo lee', () => {
    expect(PERMISOS_POR_ROL.jefatura).not.toContain('solicitud:transicionar')
    expect(PERMISOS_POR_ROL.evaluador).toContain('evaluacion:aprobar')
    expect(PERMISOS_POR_ROL.analista).not.toContain('evaluacion:aprobar')
    expect(usuarioDemo('admin').permisos.length).toBe(12)
    expect(usuarioDemo('analista').id).not.toBe(usuarioDemo('admin').id)
  })
})

describe('Permisos · destino tras el login', () => {
  it('acepta rutas internas relativas con query', () => {
    expect(destinoTrasLogin('/bandeja?q=ana')).toBe('/bandeja?q=ana')
  })

  it('rechaza redirecciones abiertas y bucles', () => {
    for (const malo of [null, undefined, '', 'https://evil.cl', '//evil.cl', '/\\evil.cl', 'bandeja', '/login', '/login?next=/', '/postular']) {
      expect(destinoTrasLogin(malo)).withContext(String(malo)).toBe('/')
    }
  })
})
