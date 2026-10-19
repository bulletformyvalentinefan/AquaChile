import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { Button, Card, Chip, Avatar, Alert, Field, Input, Select, Textarea, Kpi, Empty } from '../components/ui'
import { Bars, Donut, TrendChart } from '../components/charts'
import { ToastProvider } from '../components/Toast'
import { useToast } from '../components/useToast'

describe('Componentes · DOM y eventos reales', () => {
  let host, root
  const render = (element) => act(() => root.render(element))
  beforeEach(() => {
    host = document.createElement('div')
    document.body.appendChild(host)
    root = createRoot(host)
  })
  afterEach(() => {
    act(() => root.unmount())
    host.remove()
  })

  it('Button propaga el clic pero no permite acciones si está deshabilitado', () => {
    const click = jasmine.createSpy('click')
    render(<Button onClick={click}>Enviar</Button>)
    act(() => host.querySelector('button').click())
    expect(click).toHaveBeenCalledTimes(1)
    render(<Button variant="ghost" sm disabled className="extra" onClick={click}>Enviar</Button>)
    act(() => host.querySelector('button').click())
    expect(click).toHaveBeenCalledTimes(1)
    expect(host.querySelector('button').classList.contains('extra')).toBeTrue()
  })

  it('Field asocia su etiqueta al input y propaga los cambios', () => {
    const change = jasmine.createSpy('change')
    render(<Field label="Nombre" required hint="Obligatorio"><Input required onChange={change} /></Field>)
    const input = host.querySelector('input')
    expect(input.labels[0].textContent).toContain('Nombre')
    expect(input.required).toBeTrue()
    expect(host.textContent).toContain('Obligatorio')
    act(() => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(input, 'Persona')
      input.dispatchEvent(new Event('input', { bubbles: true }))
    })
    expect(change).toHaveBeenCalledTimes(1)
    render(<Field label="Opcional"><Input className="extra" /></Field>)
    expect(host.querySelector('b')).toBeNull()
    expect(host.querySelector('input').classList.contains('extra')).toBeTrue()
  })

  it('Select y Textarea mantienen atributos y clases personalizados', () => {
    const change = jasmine.createSpy('change')
    render(<><Select className="selector" onChange={change}><option>A</option><option>B</option></Select><Textarea className="notas" placeholder="Notas" /></>)
    const select = host.querySelector('select')
    act(() => {
      select.value = 'B'
      select.dispatchEvent(new Event('change', { bubbles: true }))
    })
    expect(select.classList.contains('selector')).toBeTrue()
    expect(change).toHaveBeenCalledTimes(1)
    expect(host.querySelector('textarea').placeholder).toBe('Notas')
    expect(host.querySelector('textarea').classList.contains('notas')).toBeTrue()
    render(<><Select /><Textarea /></>)
    expect(host.querySelectorAll('select,textarea').length).toBe(2)
  })

  it('componentes de presentación conservan sus valores y variantes', () => {
    render(<><Card><Chip>Uno</Chip><Chip solid>Dos</Chip></Card><Avatar name="Ángela Núñez" /><Avatar name="Ana" size={48} /><Kpi label="Total" value={42} /><Empty>Sin resultados</Empty></>)
    expect(host.textContent).toContain('UnoDos')
    expect(host.querySelector('[title="Ángela Núñez"]').textContent).toBe('AN')
    expect(host.querySelector('[title="Ana"]').style.width).toBe('48px')
    expect(host.textContent).toContain('42')
    expect(host.textContent).toContain('Sin resultados')
    for (const tone of [undefined, 'info', 'warn', 'err']) {
      render(<Alert tone={tone}>Mensaje</Alert>)
      expect(host.textContent).toBe('Mensaje')
    }
  })

  it('Donut sin total explícito calcula el total y no genera NaN con ceros', () => {
    render(<Donut a={2} b={1} c={1} />)
    expect(host.querySelector('text').textContent).toBe('4')
    expect(host.textContent).toContain('50%')
    render(<Donut a={0} b={0} c={0} total={0} />)
    expect(host.querySelector('text').textContent).toBe('0')
    expect(host.innerHTML).not.toMatch(/NaN|Infinity/)
  })

  it('TrendChart dibuja los puntos recibidos sin coordenadas inválidas', () => {
    const puntos = [{ etiqueta: 'sep 2026', valor: 4 }, { etiqueta: 'oct 2026', valor: 0 }, { etiqueta: 'nov 2026', valor: 9 }]
    render(<TrendChart puntos={puntos} />)
    for (const punto of puntos) expect(host.textContent).toContain(punto.etiqueta)
    expect(host.querySelectorAll('circle').length).toBe(3)
    expect(host.innerHTML).not.toMatch(/NaN|Infinity/)
    render(<TrendChart puntos={[{ etiqueta: 'único', valor: 2 }]} />)
    expect(host.querySelectorAll('circle').length).toBe(1)
    expect(host.innerHTML).not.toMatch(/NaN|Infinity/)
    render(<TrendChart puntos={[]} />)
    expect(host.querySelectorAll('circle').length).toBe(0)
  })

  it('Bars calcula proporciones y tolera lista vacía y valores cero', () => {
    render(<Bars items={[{ label: 'Demo', ext: 3, int: 1 }, { label: 'Vacío', ext: 0, int: 0 }]} />)
    expect(host.textContent).toContain('Demo')
    expect(host.querySelector('.bg-ink').style.width).toBe('75%')
    expect(host.querySelector('.bg-muted2').style.width).toBe('25%')
    expect(host.innerHTML).not.toMatch(/NaN|Infinity/)
    render(<Bars items={[]} />)
    expect(host.textContent).toBe('')
  })
})

function ToastTrigger() {
  const show = useToast()
  return <button onClick={() => show('Guardado')}>Mostrar</button>
}

describe('Toast · temporizadores y limpieza', () => {
  let host, root
  beforeEach(() => {
    jasmine.clock().install()
    host = document.createElement('div')
    document.body.appendChild(host)
    root = createRoot(host)
  })
  afterEach(() => {
    act(() => root.unmount())
    host.remove()
    jasmine.clock().uninstall()
  })

  it('reinicia el plazo cuando llega otro mensaje y se oculta a los 2400 ms', () => {
    act(() => root.render(<ToastProvider><ToastTrigger /></ToastProvider>))
    const toast = host.querySelector('.fixed')
    expect(toast.classList.contains('opacity-0')).toBeTrue()
    act(() => host.querySelector('button').click())
    expect(toast.textContent).toBe('Guardado')
    expect(toast.classList.contains('opacity-100')).toBeTrue()
    act(() => jasmine.clock().tick(2000))
    act(() => host.querySelector('button').click())
    act(() => jasmine.clock().tick(2399))
    expect(toast.classList.contains('opacity-100')).toBeTrue()
    act(() => jasmine.clock().tick(1))
    expect(toast.classList.contains('opacity-0')).toBeTrue()
  })

  it('el contexto sin proveedor es seguro y no crea mensajes', () => {
    act(() => root.render(<ToastTrigger />))
    act(() => host.querySelector('button').click())
    expect(host.querySelector('.fixed')).toBeNull()
  })
})
