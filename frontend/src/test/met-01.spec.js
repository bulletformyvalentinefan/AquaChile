// MET-01 · RF-MET-01: métricas renderizan 508/133/114 (lógica + DOM).
import { createRoot } from 'react-dom/client'
import { act } from 'react'
import { Donut } from '../components/charts'
import { METRICAS_755 } from '../lib/constants'

describe('MET-01 · donut de categorías', () => {
  let host
  let root
  beforeEach(() => {
    host = document.createElement('div')
    document.body.appendChild(host)
    root = createRoot(host)
  })
  afterEach(() => {
    act(() => root.unmount())
    host.remove()
  })

  it('expone los totales PowerBI 755 con 508/133/114', () => {
    expect(METRICAS_755.total).toBe(755)
    expect(METRICAS_755.recomendado).toBe(508)
    expect(METRICAS_755.conObservaciones).toBe(133)
    expect(METRICAS_755.noRecomendado).toBe(114)
    expect(METRICAS_755.recomendado + METRICAS_755.conObservaciones + METRICAS_755.noRecomendado).toBe(755)
  })

  it('renderiza en el DOM los valores 508, 133 y 114', () => {
    act(() => {
      root.render(
        <Donut a={METRICAS_755.recomendado} b={METRICAS_755.conObservaciones} c={METRICAS_755.noRecomendado} total={METRICAS_755.total} />,
      )
    })
    const texto = host.textContent || ''
    expect(texto).toContain('508')
    expect(texto).toContain('133')
    expect(texto).toContain('114')
  })
})
