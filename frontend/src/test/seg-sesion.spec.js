// DEV-01 · sesión, login/logout y protección de rutas internas.
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom'
import { RutaProtegida } from '../components/RutaProtegida'
import { ToastProvider } from '../components/Toast'
import { ErrorApi } from '../lib/backend'
import { CATALOGOS_VACIOS } from '../lib/estado'
import { usuarioDemo } from '../lib/permisos'
import { SesionProvider } from '../lib/sesion'
import { mensajeDeSesion, useSesion } from '../lib/useSesion'
import { LoginPage } from '../pages/LoginPage'

function apiFalsa(me, modo = 'api') {
  return {
    modo,
    me,
    todasLasSolicitudes: async () => [],
    fetchPostulaciones: async () => [],
    fetchCatalogos: async () => CATALOGOS_VACIOS,
    listarNotificaciones: async () => [],
  }
}

function authFalsa({ hay = true } = {}) {
  let alTerminar = () => {}
  const auth = {
    haySesion: jasmine.createSpy('haySesion').and.callFake(async () => hay),
    ingresar: jasmine.createSpy('ingresar').and.callFake(async (email, password) => {
      if (password !== 'correcta') throw new Error('Correo o contraseña incorrectos.')
      hay = true
    }),
    salir: jasmine.createSpy('salir').and.callFake(async () => {
      hay = false
    }),
    alTerminar: (callback) => {
      alTerminar = callback
      return () => {}
    },
    terminarDesdeAfuera: () => alTerminar(),
  }
  return auth
}

function Ubicacion() {
  const location = useLocation()
  return <output id="ruta">{location.pathname + location.search}</output>
}

function BotonSalir() {
  const { salir } = useSesion()
  return <button id="salir" onClick={() => void salir()}>salir</button>
}

const esperar = () => act(async () => {
  for (let i = 0; i < 5; i++) await new Promise((r) => setTimeout(r, 0))
})

describe('DEV-01 · sesión y rutas protegidas', () => {
  let host, root
  beforeEach(() => {
    host = document.createElement('div')
    document.body.appendChild(host)
    root = createRoot(host)
  })
  afterEach(() => {
    act(() => root.unmount())
    host.remove()
  })

  async function montar({ api, auth, ruta, alCambiarUsuarioDemo }) {
    await act(async () => {
      root.render(
        <SesionProvider api={api} auth={auth} alCambiarUsuarioDemo={alCambiarUsuarioDemo}>
          <ToastProvider>
            <MemoryRouter initialEntries={[ruta]}>
              <Ubicacion />
              <BotonSalir />
              <Routes>
                <Route path="/login" element={<LoginPage />} />
                <Route element={<RutaProtegida />}>
                  <Route path="/" element={<p id="contenido">inicio</p>} />
                  <Route path="/triaje" element={<p id="contenido">triaje</p>} />
                  <Route path="/admin" element={<p id="contenido">admin</p>} />
                </Route>
              </Routes>
            </MemoryRouter>
          </ToastProvider>
        </SesionProvider>,
      )
    })
    await esperar()
  }

  const ruta = () => host.querySelector('#ruta').textContent
  const contenido = () => host.querySelector('#contenido')?.textContent ?? null

  it('sin sesión, la navegación directa a una ruta interna lleva al login recordando el destino', async () => {
    const api = apiFalsa(jasmine.createSpy('me'))
    await montar({ api, auth: authFalsa({ hay: false }), ruta: '/triaje?x=1' })
    expect(ruta()).toBe('/login?next=%2Ftriaje%3Fx%3D1')
    expect(contenido()).toBeNull()
    expect(api.me).not.toHaveBeenCalled()
  })

  it('el rol sale de /api/me; sin permiso se muestra acceso denegado', async () => {
    await montar({ api: apiFalsa(async () => usuarioDemo('evaluador')), auth: authFalsa(), ruta: '/triaje' })
    expect(contenido()).toBeNull()
    expect(host.textContent).toContain('Acceso denegado')
  })

  it('con permiso se ve el contenido, y cerrar sesión elimina el acceso', async () => {
    const auth = authFalsa()
    await montar({ api: apiFalsa(async () => usuarioDemo('jefatura')), auth, ruta: '/admin' })
    expect(contenido()).toBe('admin')
    await act(async () => host.querySelector('#salir').click())
    await esperar()
    expect(auth.salir).toHaveBeenCalled()
    expect(ruta()).toContain('/login')
    expect(contenido()).toBeNull()
  })

  it('si la sesión termina fuera de la app (otra pestaña, expiración), se pierde el acceso', async () => {
    const auth = authFalsa()
    await montar({ api: apiFalsa(async () => usuarioDemo('admin')), auth, ruta: '/' })
    expect(contenido()).toBe('inicio')
    await act(async () => auth.terminarDesdeAfuera())
    await esperar()
    expect(contenido()).toBeNull()
    expect(host.textContent).toContain('Tu sesión terminó')
  })

  it('token vencido (401 en /api/me): cierra la sesión y pide ingresar de nuevo', async () => {
    const auth = authFalsa()
    await montar({ api: apiFalsa(async () => { throw new ErrorApi('TOKEN_INVALIDO', 'x', 401) }), auth, ruta: '/' })
    expect(auth.salir).toHaveBeenCalled()
    expect(ruta()).toContain('/login')
    expect(host.textContent).toContain('Tu sesión expiró')
  })

  it('cuenta sin perfil interno: error visible y sin contenido', async () => {
    await montar({ api: apiFalsa(async () => { throw new ErrorApi('SIN_PERFIL', 'x', 403) }), auth: authFalsa(), ruta: '/' })
    expect(contenido()).toBeNull()
    expect(host.textContent).toContain('perfil interno')
    expect(host.textContent).toContain('Reintentar')
  })

  it('login con credenciales: error genérico y luego ingreso al destino', async () => {
    const auth = authFalsa({ hay: false })
    await montar({ api: apiFalsa(async () => usuarioDemo('analista')), auth, ruta: '/login?next=/triaje' })
    const escribir = (selector, valor) => {
      const input = host.querySelector(selector)
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(input, valor)
      input.dispatchEvent(new Event('input', { bubbles: true }))
    }
    await act(async () => host.querySelector('form').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })))
    expect(host.textContent).toContain('Ingresa tu correo')
    expect(auth.ingresar).not.toHaveBeenCalled()

    act(() => {
      escribir('input[type=email]', 'ana@aquademo.cl')
      escribir('input[type=password]', 'mala')
    })
    await act(async () => host.querySelector('form').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })))
    await esperar()
    expect(host.textContent).toContain('Correo o contraseña incorrectos.')

    act(() => escribir('input[type=password]', 'correcta'))
    await act(async () => host.querySelector('form').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })))
    await esperar()
    expect(ruta()).toBe('/triaje')
    expect(contenido()).toBe('triaje')
  })

  it('reintentar vuelve a pedir el perfil después de un error', async () => {
    let intentos = 0
    const me = jasmine.createSpy('me').and.callFake(async () => {
      intentos++
      if (intentos === 1) throw new ErrorApi('SIN_CONEXION', 'Sin red', 0)
      return usuarioDemo('admin')
    })
    await montar({ api: apiFalsa(me), auth: authFalsa(), ruta: '/' })
    expect(host.textContent).toContain('Sin red')
    const reintentar = [...host.querySelectorAll('button')].find((b) => b.textContent === 'Reintentar')
    await act(async () => reintentar.click())
    await esperar()
    expect(me).toHaveBeenCalledTimes(2)
    expect(contenido()).toBe('inicio')
  })

  it('si no se puede comprobar la sesión, o el cierre falla, se trata como sin sesión', async () => {
    const auth = authFalsa()
    auth.haySesion.and.rejectWith(new Error('storage bloqueado'))
    await montar({ api: apiFalsa(jasmine.createSpy('me')), auth, ruta: '/' })
    expect(ruta()).toContain('/login')

    act(() => root.unmount())
    root = createRoot(host)
    const otra = authFalsa()
    otra.salir.and.rejectWith(new Error('red'))
    await montar({ api: apiFalsa(async () => { throw new ErrorApi('TOKEN_INVALIDO', 'x', 401) }), auth: otra, ruta: '/' })
    expect(ruta()).toContain('/login')
  })

  it('sin Supabase configurado en modo API no hay acceso', async () => {
    await montar({ api: apiFalsa(async () => usuarioDemo('admin')), auth: null, ruta: '/' })
    expect(contenido()).toBeNull()
    expect(host.textContent).toContain('no está configurada')
  })

  it('modo demo: se elige un rol ficticio de forma explícita', async () => {
    const alCambiar = jasmine.createSpy('alCambiar')
    await montar({ api: apiFalsa(null, 'demo'), auth: null, ruta: '/admin', alCambiarUsuarioDemo: alCambiar })
    expect(ruta()).toContain('/login')
    expect(host.textContent).toContain('Modo demo')
    const boton = [...host.querySelectorAll('button')].find((b) => b.textContent === 'jefatura')
    await act(async () => boton.click())
    await esperar()
    expect(alCambiar).toHaveBeenCalledWith(jasmine.objectContaining({ rol: 'jefatura' }))
    expect(contenido()).toBe('admin')
    await act(async () => host.querySelector('#salir').click())
    await esperar()
    expect(alCambiar).toHaveBeenCalledWith(null)
    expect(contenido()).toBeNull()
  })
})

describe('DEV-01 · mensajes de sesión', () => {
  it('distingue expiración, sin perfil, inactivo, red y errores genéricos', () => {
    expect(mensajeDeSesion(new ErrorApi('TOKEN_INVALIDO', 'x', 401))).toEqual(jasmine.objectContaining({ estado: 'anonimo', cerrar: true }))
    expect(mensajeDeSesion(new ErrorApi('USUARIO_INACTIVO', 'x', 403)).mensaje).toContain('desactivada')
    expect(mensajeDeSesion(new ErrorApi('SIN_CONEXION', 'Sin red', 0)).mensaje).toBe('Sin red')
    expect(mensajeDeSesion(new ErrorApi('ERROR_API', 'x', 500)).mensaje).toContain('No se pudo validar')
    expect(mensajeDeSesion('raro').estado).toBe('error')
  })
})
