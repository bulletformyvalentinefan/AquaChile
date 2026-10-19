// REQ-FE-02 · carga, error y reintento sin mostrar datos de otra clave.
import { act, useEffect } from 'react'
import { createRoot } from 'react-dom/client'
import { useCarga } from '../lib/useCarga'

let ultimo = null
function Sonda({ clave, cargar }) {
  const resultado = useCarga(clave, cargar)
  useEffect(() => {
    ultimo = resultado
  })
  return null
}

const esperar = () => act(async () => {
  for (let i = 0; i < 4; i++) await new Promise((r) => setTimeout(r, 0))
})

describe('useCarga', () => {
  let host, root
  beforeEach(() => {
    host = document.createElement('div')
    root = createRoot(host)
  })
  afterEach(() => act(() => root.unmount()))

  it('pasa por cargando → datos, y una clave nueva no muestra los datos viejos', async () => {
    const cargar = jasmine.createSpy('cargar').and.callFake(async () => 'A')
    act(() => root.render(<Sonda clave="a" cargar={cargar} />))
    expect(ultimo.cargando).toBeTrue()
    expect(ultimo.datos).toBeUndefined()
    await esperar()
    expect(ultimo).toEqual(jasmine.objectContaining({ cargando: false, datos: 'A', error: '' }))

    act(() => root.render(<Sonda clave="b" cargar={async () => 'B'} />))
    expect(ultimo.datos).toBeUndefined()
    await esperar()
    expect(ultimo.datos).toBe('B')
  })

  it('informa el error y reintenta con recargar', async () => {
    let intentos = 0
    const cargar = async () => {
      intentos++
      if (intentos === 1) throw new Error('caído')
      return 'ok'
    }
    act(() => root.render(<Sonda clave="x" cargar={cargar} />))
    await esperar()
    expect(ultimo.error).toBe('caído')
    act(() => ultimo.recargar())
    expect(ultimo.cargando).toBeTrue()
    await esperar()
    expect(ultimo.datos).toBe('ok')
    expect(intentos).toBe(2)
  })

  it('con clave null no carga nada', async () => {
    const cargar = jasmine.createSpy('cargar')
    act(() => root.render(<Sonda clave={null} cargar={cargar} />))
    await esperar()
    expect(cargar).not.toHaveBeenCalled()
    expect(ultimo).toEqual(jasmine.objectContaining({ cargando: false, datos: undefined, error: '' }))
  })
})
