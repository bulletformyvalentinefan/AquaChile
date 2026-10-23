import { act, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { Dialog } from '../components/Dialog'

describe('Detalle modal: foco y cierre', () => {
  let host, root
  function Example() {
    const [open, setOpen] = useState(false)
    return <><button onClick={() => setOpen(true)}>Abrir</button>{open && <Dialog titleId="titulo-prueba" onClose={() => setOpen(false)}>
      <h2 id="titulo-prueba">Detalle</h2><button onClick={() => setOpen(false)}>Cerrar</button><input aria-label="Notas" />
    </Dialog>}</>
  }
  beforeEach(() => {
    host = document.createElement('div')
    document.body.append(host)
    root = createRoot(host)
    act(() => root.render(<Example />))
    host.querySelector('button').focus()
    act(() => host.querySelector('button').click())
  })
  afterEach(() => { act(() => root.unmount()); host.remove() })

  it('abre como modal, lleva el foco dentro y restaura al cerrar', () => {
    const dialog = host.querySelector('dialog')
    expect(dialog.matches(':modal')).toBeTrue()
    expect(dialog.getAttribute('aria-labelledby')).toBe('titulo-prueba')
    expect(dialog.contains(document.activeElement)).toBeTrue()
    expect(document.body.style.overflow).toBe('hidden')
    act(() => dialog.querySelector('button').click())
    expect(host.querySelector('dialog')).toBeNull()
    expect(document.activeElement).toBe(host.querySelector('button'))
    expect(document.body.style.overflow).not.toBe('hidden')
  })

  it('el evento de cancelacion de Escape pide cerrar y restaura el foco', () => {
    const cancel = new Event('cancel', { bubbles: false, cancelable: true })
    act(() => host.querySelector('dialog').dispatchEvent(cancel))
    expect(cancel.defaultPrevented).toBeTrue()
    expect(host.querySelector('dialog')).toBeNull()
    expect(document.activeElement).toBe(host.querySelector('button'))
  })

  it('Tab y Shift+Tab recorren los extremos sin salir al navegador', () => {
    const dialog = host.querySelector('dialog')
    const first = dialog.querySelector('button')
    const last = dialog.querySelector('input')
    const backward = new KeyboardEvent('keydown', { key: 'Tab', shiftKey: true, bubbles: true, cancelable: true })
    act(() => first.dispatchEvent(backward))
    expect(backward.defaultPrevented).toBeTrue()
    expect(document.activeElement).toBe(last)
    const forward = new KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true })
    act(() => last.dispatchEvent(forward))
    expect(forward.defaultPrevented).toBeTrue()
    expect(document.activeElement).toBe(first)
  })

  it('no cierra al pulsar contenido y si al pulsar fuera del panel', () => {
    const dialog = host.querySelector('dialog')
    spyOn(dialog, 'getBoundingClientRect').and.returnValue({ left: 100, right: 500, top: 0, bottom: 700 })
    act(() => dialog.querySelector('h2').click())
    expect(host.querySelector('dialog')).not.toBeNull()
    act(() => dialog.dispatchEvent(new MouseEvent('click', { bubbles: true, clientX: 150, clientY: 100 })))
    expect(host.querySelector('dialog')).not.toBeNull()
    act(() => dialog.dispatchEvent(new MouseEvent('click', { bubbles: true, clientX: 50, clientY: 100 })))
    expect(host.querySelector('dialog')).toBeNull()
  })
})
