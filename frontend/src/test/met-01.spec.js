// MET-01 · RF-MET-01: las métricas se calculan sobre los datos, nunca son
// cifras fijas (DEV-07). Cambiar los datos cambia el dashboard.
import { createRoot } from 'react-dom/client'
import { act } from 'react'
import { Donut } from '../components/charts'
import { calcularMetricas, cantidadCategoria } from '../lib/logic'
import { seedSolicitudes } from '../lib/fixtures'

describe('MET-01 · métricas calculadas', () => {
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

  it('cuenta categorías, familias por origen, reclutadores y meses', () => {
    const base = seedSolicitudes().slice(0, 3)
    const lista = [
      { ...base[0], categoria: 'Recomendado', familia: 'A', origen: 'EXTERNO', reclutador: 'R1', mes: '2026-09' },
      { ...base[1], categoria: 'Recomendado', familia: 'A', origen: 'INTERNO', reclutador: 'R1', mes: '2026-10' },
      { ...base[2], categoria: '', familia: 'B', origen: 'EXTERNO', reclutador: 'R2', mes: '2026-10' },
    ]
    const metricas = calcularMetricas(lista)
    expect(metricas.total).toBe(3)
    expect(cantidadCategoria(metricas, 'Recomendado')).toBe(2)
    expect(cantidadCategoria(metricas, 'Sin categoría')).toBe(1)
    expect(cantidadCategoria(metricas, 'No recomendado')).toBe(0)
    expect(metricas.por_familia_origen).toContain({ familia: 'A', origen: 'INTERNO', cantidad: 1 })
    expect(metricas.por_reclutador[0]).toEqual({ reclutador: 'R1', cantidad: 2 })
    expect(metricas.por_mes).toEqual([{ mes: '2026-09', cantidad: 1 }, { mes: '2026-10', cantidad: 2 }])
  })

  it('el timing promedia solo los informes enviados y sin datos es null', () => {
    const [a, b] = seedSolicitudes()
    expect(calcularMetricas([{ ...a, fechaSol: '2026-10-01', fechaEnvio: '2026-10-03' }, { ...b, fechaSol: '2026-10-01', fechaEnvio: '2026-10-05' }]).timing_promedio_dias).toBe(3)
    expect(calcularMetricas([{ ...a, fechaEnvio: '' }]).timing_promedio_dias).toBeNull()
    expect(calcularMetricas([]).total).toBe(0)
  })

  it('el donut muestra las cifras calculadas y cambia con los datos', () => {
    const lista = seedSolicitudes()
    const antes = calcularMetricas(lista)
    act(() => root.render(<Donut a={cantidadCategoria(antes, 'Recomendado')} b={0} c={0} />))
    expect(host.querySelector('text').textContent).toBe(String(cantidadCategoria(antes, 'Recomendado')))

    const despues = calcularMetricas(lista.map((s) => ({ ...s, categoria: 'Recomendado' })))
    act(() => root.render(<Donut a={cantidadCategoria(despues, 'Recomendado')} b={0} c={0} />))
    expect(host.querySelector('text').textContent).toBe(String(lista.length))
    expect(host.textContent).not.toContain('755')
  })
})
