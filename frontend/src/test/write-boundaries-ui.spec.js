import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { MemoryRouter } from 'react-router-dom'
import { StoreCtx } from '../lib/useStore'
import { ToastProvider } from '../components/Toast'
import { seedSolicitudes, seedPostulaciones } from '../lib/fixtures'
import { AdminPage } from '../pages/AdminPage'

import ui from './write-boundaries-mock.cjs'
const { setFixtures, BandejaPage, PlannerPage, TriajePage, SolicitudNuevaPage, PostularPage, ArchivosPage, DetalleDrawer } = ui

describe('UI: escrituras reales bloqueadas y demo explicita', () => {
  let host, root, state, dispatch
  const button = (text) => [...host.querySelectorAll('button')].find((b) => b.textContent.includes(text))
  const click = (text) => act(() => button(text).click())
  const render = (element) => act(() => root.render(
    <MemoryRouter><StoreCtx.Provider value={{ state, dispatch }}><ToastProvider>{element}</ToastProvider></StoreCtx.Provider></MemoryRouter>,
  ))
  function change(element, value) {
    act(() => {
      const proto = element.tagName === 'TEXTAREA' ? HTMLTextAreaElement.prototype : element.tagName === 'SELECT' ? HTMLSelectElement.prototype : HTMLInputElement.prototype
      Object.getOwnPropertyDescriptor(proto, 'value').set.call(element, value)
      element.dispatchEvent(new Event(element.tagName === 'SELECT' ? 'change' : 'input', { bubbles: true }))
    })
  }
  function file(element, value) {
    act(() => {
      Object.defineProperty(element, 'files', { configurable: true, value: value ? [value] : [] })
      element.dispatchEvent(new Event('change', { bubbles: true }))
    })
  }
  const submit = () => act(() => host.querySelector('form').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })))
  function publicFields() {
    change(host.querySelector('input'), 'Persona Demo')
    change(host.querySelector('input[type=email]'), 'persona@example.cl')
    const select = host.querySelector('select')
    change(select, select.options[1].value)
    act(() => host.querySelector('input[type=checkbox]').click())
  }
  function candidate(index = 0) {
    click(state.solicitudes[0].analista)
    click(state.solicitudes[0].mes)
    const folders = [...host.querySelectorAll('button')].filter((b) => b.textContent.includes('cand'))
    act(() => folders[index].click())
  }
  beforeEach(() => {
    setFixtures(true)
    state = { rol: 'admin', solicitudes: seedSolicitudes().slice(0, 2), postulaciones: seedPostulaciones(), page: 0, perPage: 25, eventos: [], notifs: [], error: null }
    dispatch = jasmine.createSpy('dispatch')
    host = document.createElement('div')
    document.body.appendChild(host)
    root = createRoot(host)
  })
  afterEach(() => {
    act(() => root.unmount())
    host.remove()
  })

  it('Administracion conserva plantilla y eventos en el orden de lectura', () => {
    state.eventos = [{ t: '10:00', texto: 'Expediente demo revisado' }]
    render(<AdminPage />)
    const headings = [...host.querySelectorAll('h3')].map((node) => node.textContent)
    expect(headings[0]).toContain('Plantilla genérica')
    expect(headings[1]).toBe('Auditoría (eventos)')
    expect(host.textContent).toContain('10:00 — Expediente demo revisado')
  })

  it('Bandeja real es solo lectura y Excel no anuncia apertura', () => {
    setFixtures(false)
    render(<BandejaPage />)
    expect([...host.querySelectorAll('tbody input,tbody select')].every((e) => e.disabled)).toBeTrue()
    expect(host.textContent).toContain('registros cargados')
    expect(button('🗑')).toBeUndefined()
    click('Abrir en Excel')
    expect(host.textContent).toContain('no se abrió')
    expect(dispatch).not.toHaveBeenCalled()
  })

  it('Bandeja reinicia pagina al filtrar y limpiar recupera los registros', () => {
    state.page = 2
    render(<BandejaPage />)
    expect(button('Limpiar filtros').disabled).toBeTrue()
    change(host.querySelector('input'), 'nadie coincide con esta busqueda')
    expect(host.textContent).toContain('Sin coincidencias')
    expect(dispatch).toHaveBeenCalledWith({ type: 'SET_PAGE', page: 0 })
    const selects = [...host.querySelectorAll('label select')].slice(0, 4)
    for (const select of selects) change(select, select.options[1].value)
    dispatch.calls.reset()
    click('Limpiar filtros')
    expect(host.querySelector('input').value).toBe('')
    expect(selects.every((select) => select.value === '')).toBeTrue()
    expect(host.querySelectorAll('tbody tr').length).toBe(2)
    expect(dispatch).toHaveBeenCalledOnceWith({ type: 'SET_PAGE', page: 0 })
  })

  it('Bandeja diferencia lista vacia de error y de filtros sin resultados', () => {
    state.solicitudes = []
    render(<BandejaPage />)
    expect(host.textContent).toContain('No hay solicitudes cargadas')
    expect(host.textContent).not.toContain('Sin coincidencias')
    state = { ...state, error: 'error de prueba' }
    render(<BandejaPage />)
    expect(host.textContent).toContain('Los datos no pudieron cargarse')
    expect(host.textContent).not.toContain('No hay solicitudes cargadas')
  })

  it('Bandeja demo permite editar y simula papelera con aviso', () => {
    spyOn(window, 'confirm').and.returnValue(true)
    render(<BandejaPage />)
    change(host.querySelector('tbody input'), 'EDITADO')
    expect(dispatch).toHaveBeenCalledWith({ type: 'UPDATE_SOLICITUD', id: state.solicitudes[0].id, patch: { nombre: 'EDITADO' } })
    click('🗑')
    expect(dispatch).toHaveBeenCalledWith({ type: 'DELETE_SOLICITUD', id: state.solicitudes[0].id })
    expect(host.textContent).toContain('papelera simulado')
  })

  it('CSV exporta cargados filtrados y difiere limpieza de enlace y URL 1000 ms', async () => {
    jasmine.clock().install()
    try {
      state.solicitudes[0].nombre = ' =1;"\n'
      const create = spyOn(URL, 'createObjectURL').and.returnValue('blob:csv-demo')
      const revoke = spyOn(URL, 'revokeObjectURL')
      let anchor
      spyOn(HTMLAnchorElement.prototype, 'click').and.callFake(function () {
        anchor = this
        expect(anchor.isConnected).toBeTrue()
        expect(anchor.download).toBe('postulantes.csv')
      })
      render(<BandejaPage />)
      change(host.querySelector('input'), '=1;')
      click('Exportar CSV')
      expect(revoke).not.toHaveBeenCalled()
      expect(anchor.isConnected).toBeTrue()
      const text = await create.calls.mostRecent().args[0].text()
      expect(text).toContain('"\' =1;""\n"')
      expect(text).toContain(state.solicitudes[0].id)
      expect(text).not.toContain(state.solicitudes[1].id)
      act(() => jasmine.clock().tick(999))
      expect(revoke).not.toHaveBeenCalled()
      expect(anchor.isConnected).toBeTrue()
      act(() => jasmine.clock().tick(1))
      expect(revoke).toHaveBeenCalledOnceWith('blob:csv-demo')
      expect(anchor.isConnected).toBeFalse()
      expect(host.textContent).toContain('CSV exportado: registros cargados')
    } finally {
      jasmine.clock().uninstall()
    }
  })

  for (const mode of ['real', 'jefatura', 'demo']) {
    it(`Planner ${mode}: drag y drop respetan modo y rol`, () => {
      setFixtures(mode !== 'real')
      state.rol = mode === 'jefatura' ? 'jefatura' : 'admin'
      render(<PlannerPage />)
      const card = host.querySelector('[draggable]')
      expect(card.draggable).toBe(mode === 'demo')
      act(() => card.dispatchEvent(new Event('dragstart', { bubbles: true })))
      const columns = host.querySelector('[style*="repeat(4"]').children
      act(() => columns[1].dispatchEvent(new Event('drop', { bubbles: true })))
      if (mode === 'demo') {
        expect(dispatch).toHaveBeenCalledWith(jasmine.objectContaining({ type: 'MOVED_PLANNER' }))
        expect(host.textContent).toContain('movimiento simulado')
      } else expect(dispatch).not.toHaveBeenCalled()
      click('Sincronizar')
      expect(host.textContent).toContain(mode === 'real' ? 'no se sincronizó' : 'no se sincroniza')
    })
  }

  for (const key of ['Enter', ' ']) {
    it(`Planner abre detalle con ${JSON.stringify(key)} aun en solo lectura`, () => {
      setFixtures(false)
      render(<PlannerPage />)
      const card = host.querySelector('[role=button][tabindex="0"]')
      card.focus()
      const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true })
      act(() => card.dispatchEvent(event))
      expect(event.defaultPrevented).toBeTrue()
      expect(host.querySelector('dialog').textContent).toContain(state.solicitudes[0].nombre)
      expect(dispatch).not.toHaveBeenCalled()
      click('✕')
      expect(document.activeElement).toBe(card)
    })
  }

  it('Planner asocia los filtros a etiquetas y filtra las tarjetas', () => {
    render(<PlannerPage />)
    const search = host.querySelector('[role=search]')
    const input = search.querySelector('input')
    const selects = search.querySelectorAll('select')
    expect(input.labels[0].textContent).toContain('Buscar candidato o cargo')
    expect(selects[0].labels[0].textContent).toContain('Familia de cargo')
    expect(selects[1].labels[0].textContent).toContain('Reclutador')
    change(input, state.solicitudes[0].nombre)
    expect(host.querySelectorAll('[role=button]').length).toBe(1)
    change(selects[0], state.solicitudes[1].familia)
    expect(host.querySelectorAll('[role=button]').length).toBe(0)
    change(selects[0], '')
    change(selects[1], state.solicitudes[0].reclutador)
    expect(host.querySelectorAll('[role=button]').length).toBe(1)
  })

  it('Planner no abre detalle con teclas de navegacion', () => {
    render(<PlannerPage />)
    act(() => host.querySelector('[role=button]').dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true })))
    expect(host.querySelector('dialog')).toBeNull()
  })

  it('Triaje real bloquea aceptar y rechazar sin notificaciones ficticias', () => {
    setFixtures(false)
    render(<TriajePage />)
    expect(button('Aceptar').disabled).toBeTrue()
    expect(button('Rechazar').disabled).toBeTrue()
    click('Aceptar')
    click('Rechazar')
    expect(dispatch).not.toHaveBeenCalled()
    expect(host.textContent).toContain('Solo lectura')
  })

  for (const restriction of ['real', 'jefatura']) {
    it(`Planner cancela un arrastre iniciado antes de pasar a ${restriction}`, () => {
      render(<PlannerPage />)
      act(() => host.querySelector('[draggable]').dispatchEvent(new Event('dragstart', { bubbles: true })))
      if (restriction === 'real') setFixtures(false)
      else state = { ...state, rol: 'jefatura' }
      render(<PlannerPage />)
      const columns = host.querySelector('[style*="repeat(4"]').children
      act(() => columns[1].dispatchEvent(new Event('drop', { bubbles: true })))
      expect(dispatch).not.toHaveBeenCalled()
    })
  }

  it('Triaje demo conserva motivo obligatorio y decisiones simuladas', () => {
    render(<TriajePage />)
    click('Rechazar')
    expect(dispatch).not.toHaveBeenCalled()
    const select = host.querySelector('select')
    change(select, select.options[1].value)
    click('Rechazar')
    expect(dispatch).toHaveBeenCalledWith(jasmine.objectContaining({ type: 'TRIAR', accion: 'RECHAZADA', motivo: select.value }))
    expect(host.textContent).toContain('rechazo simulado')
    click('Aceptar')
    expect(dispatch).toHaveBeenCalledWith(jasmine.objectContaining({ type: 'ACEPTAR_POSTULACION', id: state.postulaciones[0].id }))
    expect(host.textContent).toContain('creación de solicitud simuladas')
  })

  for (const mode of ['real', 'jefatura']) {
    it(`Solicitud ${mode} no crea expediente`, () => {
      setFixtures(mode !== 'real')
      state.rol = mode === 'jefatura' ? 'jefatura' : 'admin'
      render(<SolicitudNuevaPage />)
      expect(button(mode === 'real' ? 'Crear expediente' : 'Simular creación').disabled).toBeTrue()
      click(mode === 'real' ? 'Crear expediente' : 'Simular creación')
      expect(dispatch).not.toHaveBeenCalled()
    })
  }

  it('Solicitud demo valida documentos y crea solo simulacion', () => {
    render(<SolicitudNuevaPage />)
    click('Simular creación')
    expect(dispatch).not.toHaveBeenCalled()
    expect(host.textContent).toContain('CV obligatorio')
    const selects = host.querySelectorAll('select')
    for (const select of selects) change(select, select.options[1].value)
    for (const input of host.querySelectorAll('input:not([type=file]):not(:disabled)')) change(input, 'DEMO')
    for (const input of host.querySelectorAll('input[type=file]')) file(input, new File(['cv'], 'demo.pdf', { type: 'application/pdf' }))
    click('Simular creación')
    expect(dispatch).toHaveBeenCalledWith(jasmine.objectContaining({ type: 'ADD_SOLICITUD' }))
    expect(host.textContent).toContain('no se crearon carpetas ni se enviaron correos')
  })

  it('Postular real deshabilita envio y protege tambien submit directo', () => {
    setFixtures(false)
    render(<PostularPage />)
    expect(host.querySelector('button[type=submit]').disabled).toBeTrue()
    submit()
    expect(host.textContent).toContain('recepción de documentos está pendiente')
    expect(host.textContent).not.toContain('postulación simulada')
    expect(host.textContent).not.toMatch(/Storage|SQL|bucket|token|endpoint/)
    expect(dispatch).not.toHaveBeenCalled()
  })

  it('Postular demo cuenta submits seguidos y mantiene el bloqueo durante 24h', () => {
    jasmine.clock().install()
    jasmine.clock().mockDate(new Date('2026-10-23T12:00:00Z'))
    try {
      render(<PostularPage />)
      const form = host.querySelector('form')
      act(() => {
        for (let i = 0; i < 10; i++) form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
      })
      expect(host.textContent).toContain('Bloqueo local de 24h')
      act(() => jasmine.clock().tick(3_600_000))
      submit()
      expect(host.textContent).toContain('Bloqueo local de 24h')
      act(() => jasmine.clock().tick(23 * 3_600_000))
      submit()
      expect(host.textContent).not.toContain('Bloqueo local de 24h')
      expect(host.textContent).toContain('Nombre incompleto')
    } finally { jasmine.clock().uninstall() }
  })

  it('Postular demo exige CV, rechaza invalido y permite solo exito simulado', () => {
    render(<PostularPage />)
    publicFields()
    submit()
    expect(host.textContent).toContain('Adjunta tu CV')
    const input = host.querySelector('input[type=file]')
    file(input, new File(['x'], 'cv.exe'))
    submit()
    expect(host.textContent).toContain('Solo se acepta')
    file(input, null)
    submit()
    expect(host.textContent).toContain('Adjunta tu CV')
    file(input, new File(['cv'], 'cv.pdf', { type: 'application/pdf' }))
    submit()
    expect(host.querySelector('h1').textContent).toBe('Demo: postulación simulada')
    expect(host.textContent).toContain('No se enviaron datos ni se almacenó tu CV')
  })

  for (const mode of ['real', 'jefatura', 'demo']) {
    it(`Detalle ${mode} protege borradores y aprobacion`, () => {
      setFixtures(mode !== 'real')
      state.rol = mode === 'jefatura' ? 'jefatura' : 'evaluador'
      state.solicitudes[0].categoria = 'Recomendado'
      render(<DetalleDrawer id={state.solicitudes[0].id} onClose={() => {}} />)
      expect(button('Guardar borrador').disabled).toBe(mode !== 'demo')
      click('Guardar borrador')
      click('Informe selección')
      if (mode !== 'real') change(host.querySelector('textarea'), 'Evidencia demo')
      else {
        expect(host.textContent).toContain('Evaluación no disponible')
        expect(host.querySelector('input[type=radio]')).toBeNull()
        expect(host.querySelector('textarea')).toBeNull()
        click('Entrevista -')
        expect(host.textContent).toContain('Notas no disponibles')
        expect(host.querySelector('textarea')).toBeNull()
      }
      const approve = button(mode === 'jefatura' ? 'Solo evaluador' : 'Aprobar y Enviar')
      expect(approve.disabled).toBe(mode !== 'demo')
      act(() => approve.click())
      if (mode === 'demo') {
        expect(dispatch).toHaveBeenCalledWith(jasmine.objectContaining({ type: 'APROBAR' }))
        expect(host.textContent).toContain('No se envió correo ni se sincronizó Planner')
      } else {
        expect(host.querySelector('fieldset').disabled).toBeTrue()
        expect(dispatch).not.toHaveBeenCalled()
      }
    })
  }

  it('Archivos distingue homonimos por UUID y permite cambiar candidato abierto', () => {
    const first = state.solicitudes[0]
    state.solicitudes = [first, { ...first, id: '22222222-2222-4222-8222-222222222222', cv: 'segundo.pdf', notas: 'SEGUNDO' }]
    render(<ArchivosPage />)
    candidate(1)
    expect(host.textContent).toContain('segundo.pdf')
    click('Notas de video llamada')
    expect(host.querySelector('textarea').value).toBe('SEGUNDO')
    change(host.querySelector('textarea'), 'Nueva nota')
    expect(dispatch).toHaveBeenCalledWith({ type: 'UPDATE_SOLICITUD', id: state.solicitudes[1].id, patch: { notas: 'Nueva nota' } })
    click('Guardar notas')
    expect(host.textContent).toContain('guardado de notas simulado')
    const folders = [...host.querySelectorAll('button')].filter((b) => b.textContent.includes('cand'))
    act(() => folders[0].click())
    expect(host.textContent).not.toContain('segundo.pdf')
    expect(host.textContent).toContain(first.cv)
    expect(host.querySelector('textarea')).toBeNull()
  })

  it('Archivos real no inventa documentos ni permite notas', () => {
    setFixtures(false)
    render(<ArchivosPage />)
    candidate()
    expect(host.textContent).toContain('Documentos no disponibles')
    expect(host.querySelector('textarea')).toBeNull()
    expect(button('Guardar notas')).toBeUndefined()
    click('Abrir en SharePoint')
    expect(host.textContent).toContain('no se abrió ninguna carpeta')
    expect(dispatch).not.toHaveBeenCalled()
  })

  it('Archivos demo no permite notas de jefatura', () => {
    state.rol = 'jefatura'
    render(<ArchivosPage />)
    candidate()
    click('Notas de video llamada')
    expect(host.querySelector('textarea').disabled).toBeTrue()
    expect(button('Guardar notas').disabled).toBeTrue()
    change(host.querySelector('textarea'), 'No guardar')
    click('Guardar notas')
    expect(dispatch).not.toHaveBeenCalled()
  })

  it('Detalle demo requiere categoria antes de aprobar y permite guardar borrador', () => {
    state.rol = 'evaluador'
    state.solicitudes[0].categoria = ''
    render(<DetalleDrawer id={state.solicitudes[0].id} onClose={() => {}} />)
    expect(button('Aprobar y Enviar').disabled).toBeTrue()
    click('Aprobar y Enviar')
    expect(dispatch).not.toHaveBeenCalled()
    click('Agendar / Enviar')
    change(host.querySelector('input'), '10/10 12:00')
    click('Guardar borrador')
    expect(dispatch).toHaveBeenCalledWith(jasmine.objectContaining({
      type: 'UPDATE_SOLICITUD',
      patch: jasmine.objectContaining({ fechaEntrev: '10/10 12:00', estado: 'Entrevista Agendada' }),
    }))
    expect(host.textContent).toContain('borrador y evento simulados')
  })
})
