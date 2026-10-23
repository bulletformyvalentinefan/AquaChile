import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { MemoryRouter } from 'react-router-dom'
import ui from './metricas-ui-mock.cjs'

const { InicioPage, MetricasPage, configure } = ui

describe('Inicio y metricas: limites de datos reales', () => {
  let host, root, dependencies
  const agregados = (patch = {}) => ({
    total: 432,
    por_categoria: [{ categoria: 'Recomendado', cantidad: 19 }, { categoria: '', cantidad: 3 }],
    por_familia_origen: [{ familia: 'Familia servidor', origen: 'EXTERNO', cantidad: 17 }],
    por_reclutador: [{ reclutador: 'Reclutador servidor', cantidad: 23 }],
    por_mes: [{ mes: '2026-10', cantidad: 101 }],
    timing_promedio_dias: 4.25,
    ...patch,
  })
  const render = (element = <MetricasPage />) => act(() => root.render(<MemoryRouter>{element}</MemoryRouter>))
  const settle = () => act(async () => { await Promise.resolve() })
  const deferred = () => {
    let resolve, reject
    const promise = new Promise((yes, no) => { resolve = yes; reject = no })
    return { promise, resolve, reject }
  }
  beforeEach(() => {
    dependencies = {
      demo: false,
      state: { rol: 'admin', solicitudes: [], notifs: [] },
      dispatch: jasmine.createSpy('dispatch'),
      auth: { perfil: { id: 'admin-1', rol: 'admin', permisos: ['metricas:ver'] }, loading: false, error: null, revision: 0 },
      fetchMetricas: jasmine.createSpy('fetchMetricas').and.resolveTo(agregados()),
    }
    configure(dependencies)
    host = document.createElement('div')
    document.body.appendChild(host)
    root = createRoot(host)
  })
  afterEach(() => {
    act(() => root.unmount())
    host.remove()
  })

  it('Inicio real etiqueta cargados y no muestra referencias, timing ni notificaciones demo', () => {
    dependencies.state.solicitudes = [{ id: '1', estado: 'Evaluación Recibida', categoria: 'Recomendado' }]
    render(<InicioPage />)
    expect(host.textContent).toContain('1 registros cargados')
    expect(host.textContent).toContain('no representa el total del servidor')
    expect(host.textContent).toContain('Recibidas (cargadas)')
    expect(host.textContent).toContain('Recomendado: 1')
    expect(host.textContent).not.toMatch(/755|2 días|PowerBI|demo|Timing/)
    expect(host.querySelector('svg')).toBeNull()
    expect(dependencies.fetchMetricas).not.toHaveBeenCalled()
    expect(dependencies.dispatch).not.toHaveBeenCalled()
  })

  it('Inicio demo preserva los KPIs y donut marcados como demo', () => {
    dependencies.demo = true
    render(<InicioPage />)
    expect(host.textContent).toContain('Demo · PowerBI · 755')
    expect(host.textContent).toContain('2 días')
    expect(host.querySelector('svg')).not.toBeNull()
    expect(dependencies.fetchMetricas).not.toHaveBeenCalled()
  })

  it('Inicio con muchas agendadas informa solo sobre cargadas sin despachar notificaciones', () => {
    dependencies.state.solicitudes = Array.from({ length: 16 }, (_, id) => ({ id, estado: 'Entrevista Agendada', categoria: '' }))
    render(<InicioPage />)
    expect(host.textContent).toContain('Cuello de botella en registros cargados')
    expect(host.textContent).toContain('Sin categoría: 16')
    expect(dependencies.dispatch).not.toHaveBeenCalled()
  })

  for (const rol of ['admin', 'jefatura']) {
    it(`consulta agregados para ${rol}, sin usar lista cargada ni split mensual inventado`, async () => {
      dependencies.auth.perfil.rol = rol
      render()
      await settle()
      expect(dependencies.fetchMetricas).toHaveBeenCalledTimes(1)
      expect(host.textContent).toContain('Total del servidor432')
      expect(host.textContent).toContain('4.25 dias')
      expect(host.textContent).toContain('Familia servidorEXTERNO17')
      expect(host.textContent).toContain('Reclutador servidor23')
      expect(host.textContent).toContain('2026-10101')
      expect(host.textContent).toContain('Recomendado19')
      expect(host.textContent).toContain('Sin categoria3')
      expect(host.textContent).not.toMatch(/755|65|35|mar–ago|2 días/)
      expect([...host.querySelectorAll('th')].map((x) => x.textContent)).not.toContain('Int')
      expect(dependencies.dispatch).not.toHaveBeenCalled()
    })
  }

  it('analista con permiso consulta solo agregados propios del servidor, no la lista cargada', async () => {
    dependencies.auth.perfil = { id: 'analista-1', rol: 'analista', permisos: ['metricas:ver'] }
    dependencies.state.solicitudes = [{ id: 'ajena' }]
    dependencies.fetchMetricas.and.resolveTo(agregados({ total: 7 }))
    render()
    await settle()
    expect(dependencies.fetchMetricas).toHaveBeenCalledTimes(1)
    expect(host.textContent).toContain('Total de tus solicitudes7')
    expect(host.textContent).toContain('Agregados de tus solicitudes calculados por el servidor')
    expect(host.textContent).not.toMatch(/globales|Total del servidor|432/)
    expect(dependencies.dispatch).not.toHaveBeenCalled()
  })

  for (const rol of ['analista', 'evaluador', 'admin']) {
    it(`no consulta el endpoint para ${rol} aunque el store diga admin`, () => {
      dependencies.auth.perfil.rol = rol
      dependencies.auth.perfil.permisos = []
      render()
      expect(host.textContent).toContain('Sin permiso para ver metricas')
      expect(dependencies.fetchMetricas).not.toHaveBeenCalled()
    })
  }

  for (const auth of [{ perfil: null, loading: true }, { perfil: null, error: 'Error' }, { perfil: null }]) {
    it(`no consulta sin perfil confirmado: ${JSON.stringify(auth)}`, () => {
      Object.assign(dependencies.auth, auth)
      render()
      expect(host.querySelector('[role=status], [role=alert]')).not.toBeNull()
      expect(dependencies.fetchMetricas).not.toHaveBeenCalled()
    })
  }

  it('muestra carga sin fixtures y reemplaza por agregados al resolver', async () => {
    const request = deferred()
    dependencies.fetchMetricas.and.returnValue(request.promise)
    render()
    expect(host.querySelector('[role=status]').textContent).toContain('Cargando metricas')
    expect(host.textContent).not.toMatch(/755|432|2 días/)
    await act(async () => request.resolve(agregados()))
    expect(host.querySelector('[role=status]')).toBeNull()
    expect(host.textContent).toContain('Total del servidor432')
  })

  it('error y retry no recuperan fixtures ni revelan el error interno', async () => {
    dependencies.fetchMetricas.and.rejectWith(new Error('token secreto'))
    render()
    await settle()
    expect(host.querySelector('[role=alert]').textContent).toContain('No se pudieron cargar')
    expect(host.textContent).not.toMatch(/755|token secreto/)
    const request = deferred()
    dependencies.fetchMetricas.and.returnValue(request.promise)
    act(() => host.querySelector('button').click())
    expect(host.querySelector('[role=status]')).not.toBeNull()
    await act(async () => request.resolve(agregados()))
    expect(dependencies.fetchMetricas).toHaveBeenCalledTimes(2)
    expect(host.querySelector('[role=alert]')).toBeNull()
    expect(host.textContent).toContain('Total del servidor432')
  })

  it('rechaza una respuesta demo en modo real', async () => {
    dependencies.fetchMetricas.and.resolveTo({ total: 755 })
    render()
    await settle()
    expect(host.querySelector('[role=alert]')).not.toBeNull()
    expect(host.textContent).not.toContain('755')
  })

  it('vacio y timing null se muestran sin inventar datos ni convertir null a cero', async () => {
    dependencies.fetchMetricas.and.resolveTo(agregados({ total: 0, por_categoria: [], por_familia_origen: [], por_reclutador: [], por_mes: [], timing_promedio_dias: null }))
    render()
    await settle()
    expect(host.textContent).toContain('Total del servidor0')
    expect(host.textContent).toContain('Sin registros para metricas')
    expect(host.textContent).toContain('Sin datos de timing')
    expect(host.querySelectorAll('table').length).toBe(0)
    expect(host.textContent).not.toMatch(/0 dias|755|2 días/)
  })

  it('timing cero es un dato valido', async () => {
    dependencies.fetchMetricas.and.resolveTo(agregados({ timing_promedio_dias: 0 }))
    render()
    await settle()
    expect(host.textContent).toContain('0 dias')
    expect(host.textContent).not.toContain('Sin datos de timing')
  })

  it('descarta respuestas pendientes al perder acceso y al cambiar de perfil', async () => {
    const old = deferred()
    dependencies.fetchMetricas.and.returnValue(old.promise)
    render()
    dependencies.auth.perfil = { id: 'evaluador', rol: 'evaluador', permisos: [] }
    render()
    await act(async () => old.resolve(agregados()))
    expect(host.textContent).not.toContain('432')
    expect(dependencies.fetchMetricas).toHaveBeenCalledTimes(1)
    const next = deferred()
    dependencies.fetchMetricas.and.returnValue(next.promise)
    dependencies.auth.perfil = { id: 'admin-2', rol: 'admin', permisos: ['metricas:ver'] }
    render()
    expect(host.textContent).not.toContain('432')
    await act(async () => next.resolve(agregados({ total: 88 })))
    expect(host.textContent).toContain('Total del servidor88')
  })

  it('un nuevo perfil global no hereda agregados ya cargados', async () => {
    render()
    await settle()
    const next = deferred()
    dependencies.fetchMetricas.and.returnValue(next.promise)
    dependencies.auth.perfil = { id: 'admin-2', rol: 'admin', permisos: ['metricas:ver'] }
    render()
    expect(host.textContent).not.toContain('432')
    expect(host.querySelector('[role=status]')).not.toBeNull()
    await act(async () => next.reject(new Error('fallo')))
    expect(host.querySelector('[role=alert]')).not.toBeNull()
  })

  it('ignora respuestas tras desmontaje', async () => {
    const request = deferred()
    dependencies.fetchMetricas.and.returnValue(request.promise)
    render()
    const signal = dependencies.fetchMetricas.calls.first().args[0]
    expect(signal.aborted).toBeFalse()
    act(() => root.render(null))
    expect(signal.aborted).toBeTrue()
    await act(async () => request.resolve(agregados()))
    expect(host.textContent).toBe('')
  })

  it('al pasar de admin a analista no conserva ni acepta agregados globales pendientes', async () => {
    const global = deferred()
    const propias = deferred()
    dependencies.fetchMetricas.and.returnValues(global.promise, propias.promise)
    render()
    dependencies.auth.perfil = { id: 'analista-1', rol: 'analista', permisos: ['metricas:ver'] }
    render()
    await act(async () => global.resolve(agregados()))
    expect(host.textContent).not.toMatch(/432|globales|Total del servidor/)
    await act(async () => propias.resolve(agregados({ total: 7 })))
    expect(host.textContent).toContain('Total de tus solicitudes7')
    expect(dependencies.fetchMetricas).toHaveBeenCalledTimes(2)
  })

  it('metricas demo conserva graficos y explicita simulacion sin llamar API', () => {
    dependencies.demo = true
    render()
    expect(host.textContent).toContain('Demo · datos simulados: 755')
    expect(host.textContent).toContain('ilustrativos')
    expect(host.querySelectorAll('svg').length).toBe(2)
    expect(dependencies.fetchMetricas).not.toHaveBeenCalled()
  })
})
