import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { AuthProvider, useAuth } from '../lib/auth'
import { AuthGuard } from '../components/AuthGuard'
import { StoreProvider, useStoreStatus } from '../lib/store'
import { useStore } from '../lib/useStore'
import { resolveDataConfig } from '../lib/data-config'
import { MemoryRouter } from 'react-router-dom'
import { Layout } from '../components/Layout'
import { seedSolicitudes, seedPostulaciones } from '../lib/fixtures'

const perfil = { id: '11111111-1111-4111-8111-111111111111', email: 'demo@example.test', nombre: 'Demo', rol: 'evaluador', permisos: ['solicitud:ver_propias'] }
const deferred = () => { let resolve; const promise = new Promise((r) => { resolve = r }); return { promise, resolve } }
function Probe() {
  const { state, dispatch } = useStore()
  const { retry } = useStoreStatus()
  return <><output>{JSON.stringify(state)}</output><button onClick={retry}>retry</button><button onClick={() => dispatch({ type: 'SET_ROL', rol: 'admin' })}>role</button></>
}
function SessionProbe() {
  const auth = useAuth()
  return <><output>{auth.perfil?.id || 'sin perfil'}</output><button onClick={() => void auth.logout()}>logout</button><button onClick={auth.retry}>retry session</button></>
}
function CaptureStore({ capture, children }) {
  capture(useStore())
  return children
}

describe('Auth y store · aislamiento de sesion', () => {
  let host, root
  beforeEach(() => { jasmine.clock().install(); host = document.createElement('div'); document.body.appendChild(host); root = createRoot(host) })
  afterEach(() => { act(() => root.unmount()); host.remove(); jasmine.clock().uninstall() })
  const flushTimers = async () => { await act(async () => jasmine.clock().tick(0)) }
  const render = async (element) => { await act(async () => root.render(element)); await flushTimers() }
  const state = () => JSON.parse(host.querySelector('output').textContent)

  it('solo fixtures explicitos habilitan demo; configuracion invalida sigue en API', () => {
    expect(resolveDataConfig({ VITE_DATA_MODE: 'fixtures' })).toEqual({ mode: 'fixtures', url: '', error: null })
    expect(resolveDataConfig({})).toEqual({ mode: 'api', url: '', error: 'Configura VITE_API_URL para usar la API.' })
    expect(resolveDataConfig({ VITE_DATA_MODE: 'api' })).toEqual({ mode: 'api', url: '', error: 'Configura VITE_API_URL para usar la API.' })
    expect(resolveDataConfig({ VITE_API_URL: 'https://api.example.test/' }).error).toBeNull()
    expect(resolveDataConfig({ VITE_DATA_MODE: 'api', VITE_API_URL: 'https://api.example.test/' })).toEqual({ mode: 'api', url: 'https://api.example.test', error: null })
    expect(resolveDataConfig({ VITE_DATA_MODE: 'typo', VITE_API_URL: 'https://api.example.test' }).error).toBe('VITE_DATA_MODE debe ser api o fixtures.')
  })

  it('no carga triaje sin permiso ni permite cambiar el rol real', async () => {
    const solicitudes = jasmine.createSpy().and.resolveTo([])
    const postulaciones = jasmine.createSpy().and.resolveTo([])
    await render(<StoreProvider perfil={perfil} loadSolicitudes={solicitudes} loadPostulaciones={postulaciones}><Probe /></StoreProvider>)
    expect(solicitudes).toHaveBeenCalledTimes(1)
    expect(postulaciones).not.toHaveBeenCalled()
    act(() => host.querySelectorAll('button')[1].click())
    expect(state().rol).toBe('evaluador')
    expect(state().solicitudes).toEqual([])
  })

  it('dispatch real solo permite inicializacion, paginacion y errores', async () => {
    let store
    await render(<StoreProvider perfil={perfil}><CaptureStore capture={(value) => { store = value }}><Probe /></CaptureStore></StoreProvider>)
    const solicitudes = seedSolicitudes().slice(0, 1)
    const postulaciones = seedPostulaciones().slice(0, 1)
    act(() => {
      store.dispatch({ type: 'INIT_SOLICITUDES', solicitudes })
      store.dispatch({ type: 'INIT_POSTULACIONES', postulaciones })
      store.dispatch({ type: 'SET_PER_PAGE', perPage: 10 })
      store.dispatch({ type: 'SET_PAGE', page: 2 })
      store.dispatch({ type: 'SET_ERROR', error: 'error visible' })
    })
    expect(state()).toEqual(jasmine.objectContaining({ solicitudes, postulaciones, page: 2, perPage: 10, error: 'error visible' }))
    const before = state()
    const id = solicitudes[0].id
    for (const action of [
      { type: 'SET_ROL', rol: 'admin' },
      { type: 'ADD_SOLICITUD', solicitud: solicitudes[0] },
      { type: 'UPDATE_SOLICITUD', id, patch: { nombre: 'Cambio ficticio' } },
      { type: 'DELETE_SOLICITUD', id },
      { type: 'MOVED_PLANNER', id, destino: 'Informe enviado' },
      { type: 'APROBAR', id, categoria: 'Recomendado' },
      { type: 'TRIAR', id: postulaciones[0].id, accion: 'ACEPTADA', motivo: '' },
      { type: 'ACEPTAR_POSTULACION', id: postulaciones[0].id, solicitudId: id, fecha: '2026-10-23T12:00:00Z' },
      { type: 'EVENTO', texto: 'Evento ficticio' },
      { type: 'NOTIF', texto: 'Notificacion ficticia', para: 'todos' },
      { type: 'READ_NOTIF', id: 1 },
    ]) {
      act(() => store.dispatch(action))
      expect(state()).withContext(action.type).toEqual(before)
    }
  })

  it('APROBAR en demo no anuncia correo ni Planner reales', async () => {
    let store
    await render(<StoreProvider demo><CaptureStore capture={(value) => { store = value }}><Probe /></CaptureStore></StoreProvider>)
    const id = store.state.solicitudes[0].id
    act(() => store.dispatch({ type: 'APROBAR', id, categoria: 'Recomendado' }))
    expect(state().eventos[0].texto).toContain('Aprobacion simulada')
    expect(state().eventos[0].texto).toContain('sin envio de correo')
  })

  it('aceptar en demo crea un unico expediente aunque se repita en el mismo render', async () => {
    let store
    await render(<StoreProvider demo><CaptureStore capture={(value) => { store = value }}><Probe /></CaptureStore></StoreProvider>)
    const post = store.state.postulaciones.find((p) => p.estado === 'PENDIENTE')
    const total = store.state.solicitudes.length
    const action = { type: 'ACEPTAR_POSTULACION', id: post.id, solicitudId: '44444444-4444-4444-8444-444444444444', fecha: '2026-10-23T12:00:00Z' }
    act(() => { store.dispatch(action); store.dispatch({ ...action, solicitudId: '55555555-5555-4555-8555-555555555555' }) })
    expect(state().solicitudes.length).toBe(total + 1)
    expect(state().solicitudes[0]).toEqual(jasmine.objectContaining({ id: action.solicitudId, nombre: post.nombreCompleto, estado: 'Evaluación Recibida' }))
    expect(state().postulaciones.find((p) => p.id === post.id)).toEqual(jasmine.objectContaining({ estado: 'ACEPTADA', decidedBy: 'admin', decidedAt: action.fecha }))
    expect(state().eventos.length).toBe(1)
    expect(state().notifs.length).toBe(1)
  })

  it('aceptar sin permiso o sobre una postulación inexistente no modifica la demo', async () => {
    let store
    await render(<StoreProvider demo><CaptureStore capture={(value) => { store = value }}><Probe /></CaptureStore></StoreProvider>)
    const action = { type: 'ACEPTAR_POSTULACION', id: store.state.postulaciones[0].id, solicitudId: '44444444-4444-4444-8444-444444444444', fecha: '2026-10-23T12:00:00Z' }
    act(() => store.dispatch({ ...action, id: 'no existe' }))
    expect(state().eventos).toEqual([])
    act(() => store.dispatch({ type: 'SET_ROL', rol: 'evaluador' }))
    const before = state()
    act(() => store.dispatch(action))
    expect(state()).toEqual(before)
  })

  it('fallo deja datos vacios y reintento carga los UUID sin fixtures', async () => {
    const load = jasmine.createSpy().and.rejectWith(new Error('sin red'))
    await render(<StoreProvider perfil={perfil} loadSolicitudes={load}><Probe /></StoreProvider>)
    expect(state().solicitudes).toEqual([])
    expect(state().error).toContain('sin red')
    load.and.resolveTo([{ id: perfil.id }])
    await act(async () => host.querySelector('button').click())
    expect(state().error).toBeNull()
    expect(state().solicitudes[0].id).toBe(perfil.id)
  })

  it('invalida cargas anteriores al cambiar perfil', async () => {
    const old = deferred()
    const load = jasmine.createSpy().and.returnValues(old.promise, Promise.resolve([]))
    await render(<StoreProvider perfil={perfil} loadSolicitudes={load}><Probe /></StoreProvider>)
    const signal = load.calls.first().args[0]
    expect(signal.aborted).toBeFalse()
    await render(<StoreProvider perfil={{ ...perfil, id: 'otra-sesion' }} loadSolicitudes={load}><Probe /></StoreProvider>)
    expect(signal.aborted).toBeTrue()
    expect(load.calls.mostRecent().args[0].aborted).toBeFalse()
    await act(async () => old.resolve([{ id: 'anterior' }]))
    expect(state().solicitudes).toEqual([])
  })

  it('demo explicita conserva selector mediante SET_ROL y fixtures', async () => {
    await render(<StoreProvider demo><Probe /></StoreProvider>)
    expect(state().solicitudes.length).toBeGreaterThan(0)
    expect(state().postulaciones.length).toBeGreaterThan(0)
    act(() => host.querySelectorAll('button')[1].click())
    expect(state().rol).toBe('admin')
  })

  function clientMock(session = null) {
    let notify
    const unsubscribe = jasmine.createSpy()
    const client = { auth: {
      getSession: jasmine.createSpy().and.resolveTo({ data: { session }, error: null }),
      onAuthStateChange: (callback) => { notify = callback; return { data: { subscription: { unsubscribe } } } },
      signInWithPassword: jasmine.createSpy().and.resolveTo({ error: null }),
      signOut: jasmine.createSpy().and.callFake(async () => { client.auth.getSession.and.resolveTo({ data: { session: null }, error: null }); notify('SIGNED_OUT', null); return { error: null } }),
    } }
    return { client, notify: (...args) => notify(...args), unsubscribe }
  }

  it('guarda no monta contenido interno sin sesion y envia login a Supabase', async () => {
    const { client } = clientMock()
    const fetchPerfil = jasmine.createSpy().and.resolveTo(perfil)
    await render(<AuthProvider client={client} fetchPerfil={fetchPerfil}><AuthGuard><span>privado</span></AuthGuard></AuthProvider>)
    expect(host.textContent).not.toContain('privado')
    expect(fetchPerfil).not.toHaveBeenCalled()
    await act(async () => host.querySelector('form').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })))
    expect(client.auth.signInWithPassword).toHaveBeenCalled()
  })

  it('guarda bloquea submits duplicados incluso antes del siguiente render', async () => {
    const { client } = clientMock()
    const pending = deferred()
    client.auth.signInWithPassword.and.returnValue(pending.promise)
    await render(<AuthProvider client={client} fetchPerfil={async () => perfil}><AuthGuard><span>privado</span></AuthGuard></AuthProvider>)
    const form = host.querySelector('form')
    act(() => {
      form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
      form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
    })
    expect(client.auth.signInWithPassword).toHaveBeenCalledTimes(1)
    expect(host.querySelector('button[type="submit"], form button').disabled).toBeTrue()
    await act(async () => pending.resolve({ error: null }))
    expect(host.querySelector('form button').disabled).toBeFalse()
  })

  it('difiere fetchPerfil fuera del callback Auth e invalida perfil antes del timer', async () => {
    const mock = clientMock()
    let insideCallback = false
    const fetchPerfil = jasmine.createSpy().and.callFake(async () => {
      expect(insideCallback).toBeFalse()
      return perfil
    })
    await render(<AuthProvider client={mock.client} fetchPerfil={fetchPerfil}><SessionProbe /></AuthProvider>)
    act(() => {
      insideCallback = true
      mock.notify('SIGNED_IN', { access_token: 'ficticio' })
      expect(fetchPerfil).not.toHaveBeenCalled()
      insideCallback = false
    })
    await flushTimers()
    expect(fetchPerfil).toHaveBeenCalledTimes(1)
    expect(host.querySelector('output').textContent).toBe(perfil.id)
    act(() => mock.notify('TOKEN_REFRESHED', { access_token: 'rotado' }))
    expect(host.querySelector('output').textContent).toBe('sin perfil')
    expect(fetchPerfil).toHaveBeenCalledTimes(1)
    act(() => mock.notify('SIGNED_OUT', null))
    await flushTimers()
    expect(fetchPerfil).toHaveBeenCalledTimes(1)
    expect(host.querySelector('output').textContent).toBe('sin perfil')
  })

  it('retry elimina el perfil antes de recuperar sesion y no lo restaura ante error', async () => {
    const mock = clientMock({ access_token: 'ficticio' })
    const fetchPerfil = jasmine.createSpy().and.resolveTo(perfil)
    await render(<AuthProvider client={mock.client} fetchPerfil={fetchPerfil}><SessionProbe /></AuthProvider>)
    expect(host.querySelector('output').textContent).toBe(perfil.id)
    const session = deferred()
    mock.client.auth.getSession.and.returnValue(session.promise)
    act(() => [...host.querySelectorAll('button')].find((b) => b.textContent === 'retry session').click())
    expect(host.querySelector('output').textContent).toBe('sin perfil')
    await act(async () => session.resolve({ data: { session: null }, error: new Error('sin sesion') }))
    expect(host.querySelector('output').textContent).toBe('sin perfil')
    expect(fetchPerfil).toHaveBeenCalledTimes(1)
  })

  it('invalida perfil pendiente al cerrar sesion y limpia suscripcion', async () => {
    const mock = clientMock({ access_token: 'ficticio' })
    const pending = deferred()
    const fetchPerfil = jasmine.createSpy().and.returnValue(pending.promise)
    await render(<AuthProvider client={mock.client} fetchPerfil={fetchPerfil}><SessionProbe /></AuthProvider>)
    const signal = fetchPerfil.calls.first().args[0]
    expect(signal.aborted).toBeFalse()
    await act(async () => host.querySelector('button').click())
    expect(signal.aborted).toBeTrue()
    await act(async () => pending.resolve(perfil))
    expect(host.textContent).toContain('sin perfil')
    expect(mock.client.auth.signOut).toHaveBeenCalled()
    await render(<div />)
    expect(mock.unsubscribe).toHaveBeenCalled()
  })

  it('error de perfil es visible y no monta paginas internas', async () => {
    const { client } = clientMock({ access_token: 'ficticio' })
    await render(<AuthProvider client={client} fetchPerfil={async () => { throw new Error('403') }}><AuthGuard><span>privado</span></AuthGuard></AuthProvider>)
    expect(host.querySelector('[role="alert"]').textContent).toContain('perfil')
    expect(host.textContent).not.toContain('privado')
  })

  it('perfil tardio de otra sesion no reemplaza el perfil vigente', async () => {
    const mock = clientMock({ access_token: 'anterior' })
    const old = deferred()
    const fetchPerfil = jasmine.createSpy().and.returnValues(old.promise, Promise.resolve({ ...perfil, id: 'sesion-vigente' }))
    await render(<AuthProvider client={mock.client} fetchPerfil={fetchPerfil}><SessionProbe /></AuthProvider>)
    await act(async () => mock.notify('SIGNED_IN', { access_token: 'vigente' }))
    await flushTimers()
    await act(async () => old.resolve(perfil))
    expect(host.textContent).toContain('sesion-vigente')
    expect(host.textContent).not.toContain(perfil.id)
  })

  it('guarda rechaza rutas sin permiso y demo no requiere Supabase', async () => {
    const { client } = clientMock({ access_token: 'ficticio' })
    const fetchPerfil = async () => perfil
    await render(<AuthProvider client={client} fetchPerfil={fetchPerfil}><AuthGuard permisos={['postulacion:aceptar']}><span>triaje</span></AuthGuard></AuthProvider>)
    expect(host.textContent).toContain('Sin permiso')
    await render(<AuthProvider demo client={null} fetchPerfil={fetchPerfil}><AuthGuard><span>demo explicita</span></AuthGuard></AuthProvider>)
    expect(host.textContent).toBe('demo explicita')
  })

  it('Layout solo muestra selector en demo y en modo real expone error y reintento', async () => {
    const mock = clientMock({ access_token: 'ficticio' })
    const fetchPerfil = async () => perfil
    const load = jasmine.createSpy().and.rejectWith(new Error('sin red'))
    await render(<MemoryRouter><AuthProvider client={mock.client} fetchPerfil={fetchPerfil}><StoreProvider perfil={perfil} loadSolicitudes={load}><Layout><p>contenido</p></Layout></StoreProvider></AuthProvider></MemoryRouter>)
    expect(host.querySelector('select')).toBeNull()
    expect(host.textContent).toContain('Cerrar sesion')
    expect(host.querySelector('[role="alert"]').textContent).toContain('sin red')
    expect(host.querySelector('a[href="/triaje"]')).toBeNull()
    load.and.resolveTo([])
    await act(async () => [...host.querySelectorAll('button')].find((b) => b.textContent === 'Reintentar').click())
    expect(host.querySelector('[role="alert"]')).toBeNull()
    await render(<MemoryRouter><AuthProvider demo client={null} fetchPerfil={fetchPerfil}><StoreProvider demo><Layout><p>demo</p></Layout></StoreProvider></AuthProvider></MemoryRouter>)
    expect(host.querySelector('select')).not.toBeNull()
    expect(host.textContent).toContain('datos simulados')
  })

  it('Layout real filtra permisos y no muestra badges ni notificaciones simuladas', async () => {
    const mock = clientMock({ access_token: 'ficticio' })
    const current = { ...perfil, permisos: ['solicitud:ver_propias', 'solicitud:crear'] }
    await render(<MemoryRouter><AuthProvider client={mock.client} fetchPerfil={async () => current}><StoreProvider perfil={current}><Layout><p>contenido</p></Layout></StoreProvider></AuthProvider></MemoryRouter>)
    const createLink = host.querySelector('a[href="/solicitud/nueva"]')
    expect(createLink).not.toBeNull()
    expect(createLink.textContent).not.toContain('12')
    expect(host.textContent).toContain('+ Nueva solicitud')
    expect(host.querySelector('a[href="/metricas"]')).toBeNull()
    act(() => host.querySelector('[aria-label="Notificaciones"]').click())
    expect(host.textContent).toContain('Notificaciones pendientes de integracion en modo real.')
    expect(host.textContent).not.toContain('Sin notificaciones.')
  })

  it('Layout demo filtra notificaciones y contador por rol o todos', async () => {
    let store
    await render(<MemoryRouter><AuthProvider demo client={null} fetchPerfil={async () => perfil}><StoreProvider demo><CaptureStore capture={(value) => { store = value }}><Layout><p>demo</p></Layout></CaptureStore></StoreProvider></AuthProvider></MemoryRouter>)
    act(() => {
      store.dispatch({ type: 'SET_ROL', rol: 'analista' })
      store.dispatch({ type: 'NOTIF', para: 'analista', texto: 'Solo analista' })
      store.dispatch({ type: 'NOTIF', para: 'evaluador', texto: 'Solo evaluador' })
      store.dispatch({ type: 'NOTIF', para: 'todos', texto: 'Para todos' })
    })
    const trigger = host.querySelector('[aria-label="Notificaciones"]')
    expect(trigger.textContent).toContain('2')
    act(() => trigger.click())
    expect(host.textContent).toContain('Solo analista')
    expect(host.textContent).toContain('Para todos')
    expect(host.textContent).not.toContain('Solo evaluador')
    act(() => store.dispatch({ type: 'SET_ROL', rol: 'evaluador' }))
    expect(host.textContent).not.toContain('Solo analista')
    expect(host.textContent).toContain('Solo evaluador')
    expect(host.textContent).toContain('Para todos')
  })
})
