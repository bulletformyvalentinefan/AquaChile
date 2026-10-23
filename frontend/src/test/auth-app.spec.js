import { act } from 'react'
import { createRoot } from 'react-dom/client'
import app from './auth-app-mock.cjs'

describe('App · rutas publicas y privadas', () => {
  let host, root, dependencies, originalPath
  beforeEach(() => {
    jasmine.clock().install()
    originalPath = location.pathname + location.search
    dependencies = {
      demo: false,
      client: { auth: {
        getSession: jasmine.createSpy().and.resolveTo({ data: { session: null }, error: null }),
        onAuthStateChange: jasmine.createSpy().and.returnValue({ data: { subscription: { unsubscribe() {} } } }),
      } },
      fetchPerfil: jasmine.createSpy(),
      fetchSolicitudes: jasmine.createSpy().and.resolveTo([]),
      fetchPostulaciones: jasmine.createSpy().and.resolveTo([]),
    }
    app.configure(dependencies)
    host = document.createElement('div')
    document.body.appendChild(host)
    root = createRoot(host)
  })
  afterEach(() => {
    act(() => root.unmount())
    host.remove()
    history.replaceState(null, '', originalPath)
    jasmine.clock().uninstall()
  })
  const renderPath = async (path) => {
    history.replaceState(null, '', path)
    await act(async () => root.render(<app.App />))
    await act(async () => jasmine.clock().tick(0))
  }

  it('/postular no inicia Auth ni store interno', async () => {
    await renderPath('/postular')
    expect(host.textContent).toContain('Postula a una oportunidad')
    expect(dependencies.client.auth.getSession).not.toHaveBeenCalled()
    expect(dependencies.client.auth.onAuthStateChange).not.toHaveBeenCalled()
    expect(dependencies.fetchPerfil).not.toHaveBeenCalled()
    expect(dependencies.fetchSolicitudes).not.toHaveBeenCalled()
    expect(dependencies.fetchPostulaciones).not.toHaveBeenCalled()
  })

  for (const demo of [false, true]) {
    it(`ruta inexistente muestra 404 sin consultas internas (demo=${demo})`, async () => {
      dependencies.demo = demo
      await renderPath('/direccion-que-no-existe')
      expect(host.querySelector('h1').textContent).toBe('Página no encontrada')
      expect(dependencies.fetchSolicitudes).not.toHaveBeenCalled()
      expect(dependencies.client.auth.getSession).not.toHaveBeenCalled()
      expect(host.querySelector('a[href="/"]').textContent).toBe('Volver al inicio')
      await act(async () => host.querySelector('a[href="/postular"]').click())
      expect(host.textContent).toContain('Postula a una oportunidad')
    })
  }

  it('/bandeja exige login antes de consultar datos', async () => {
    await renderPath('/bandeja')
    expect(host.textContent).toContain('Iniciar sesion')
    expect(dependencies.fetchSolicitudes).not.toHaveBeenCalled()
    expect(dependencies.fetchPostulaciones).not.toHaveBeenCalled()
  })

  it('sesion con perfil evaluador carga solicitudes pero no triaje', async () => {
    dependencies.client.auth.getSession.and.resolveTo({ data: { session: { access_token: 'ficticio' } }, error: null })
    dependencies.fetchPerfil.and.resolveTo({ id: '11111111-1111-4111-8111-111111111111', nombre: 'Demo', rol: 'evaluador', email: 'demo@example.test', permisos: ['solicitud:ver_propias'] })
    await renderPath('/triaje')
    expect(host.textContent).toContain('Sin permiso')
    expect(dependencies.fetchPerfil).toHaveBeenCalled()
    expect(dependencies.fetchSolicitudes).toHaveBeenCalledTimes(1)
    expect(dependencies.fetchPostulaciones).not.toHaveBeenCalled()
    expect(host.querySelector('select')).toBeNull()
  })

  it('consulta triaje solo cuando el perfil tiene permiso', async () => {
    dependencies.client.auth.getSession.and.resolveTo({ data: { session: { access_token: 'ficticio' } }, error: null })
    dependencies.fetchPerfil.and.resolveTo({ id: '11111111-1111-4111-8111-111111111111', nombre: 'Demo', rol: 'analista', email: 'demo@example.test', permisos: ['solicitud:ver_propias', 'postulacion:aceptar'] })
    await renderPath('/')
    expect(dependencies.fetchPostulaciones).toHaveBeenCalledTimes(1)
    expect(host.querySelector('select')).toBeNull()
  })

  it('bloquea ruta y accesos de nueva solicitud sin solicitud:crear', async () => {
    dependencies.client.auth.getSession.and.resolveTo({ data: { session: { access_token: 'ficticio' } }, error: null })
    dependencies.fetchPerfil.and.resolveTo({ id: '11111111-1111-4111-8111-111111111111', nombre: 'Demo', rol: 'evaluador', email: 'demo@example.test', permisos: ['solicitud:ver_propias'] })
    await renderPath('/solicitud/nueva')
    expect(host.textContent).toContain('Sin permiso')
    expect(host.textContent).not.toContain('+ Nueva solicitud')
    expect(host.querySelector('a[href="/solicitud/nueva"]')).toBeNull()
    expect(host.querySelector('a[href="/metricas"]')).toBeNull()
  })

  it('permite nueva solicitud y metricas segun permisos sin badge demo', async () => {
    dependencies.client.auth.getSession.and.resolveTo({ data: { session: { access_token: 'ficticio' } }, error: null })
    dependencies.fetchPerfil.and.resolveTo({ id: '11111111-1111-4111-8111-111111111111', nombre: 'Demo', rol: 'analista', email: 'demo@example.test', permisos: ['solicitud:crear', 'metricas:ver'] })
    await renderPath('/solicitud/nueva')
    expect(host.textContent).not.toContain('Sin permiso')
    expect(host.textContent).toContain('+ Nueva solicitud')
    expect(host.querySelector('a[href="/solicitud/nueva"]').textContent).not.toContain('12')
    expect(host.querySelector('a[href="/metricas"]')).not.toBeNull()
  })
})
