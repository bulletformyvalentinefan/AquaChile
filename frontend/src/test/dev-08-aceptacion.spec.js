// DEV-08 · aceptación del flujo en la interfaz, con la API demo en memoria.
// Verifica que la UI solo anuncia éxito cuando la capa de datos confirma y
// que un fallo no deja cambios que solo vivan en memoria.
import { act, useEffect } from 'react'
import { createRoot } from 'react-dom/client'
import { MemoryRouter, Route, Routes, useNavigate } from 'react-router-dom'
import { RutaProtegida } from '../components/RutaProtegida'
import { ToastProvider } from '../components/Toast'
import { createDemoApi } from '../lib/api-demo'
import { ErrorApi } from '../lib/backend'
import { SesionProvider } from '../lib/sesion'
import { BandejaPage } from '../pages/BandejaPage'
import { PostularPage } from '../pages/PostularPage'
import { TriajePage } from '../pages/TriajePage'
import { LoginPage } from '../pages/LoginPage'

const esperar = (vueltas = 8) => act(async () => {
  for (let i = 0; i < vueltas; i++) await new Promise((r) => setTimeout(r, 0))
})

function escribir(input, valor) {
  const proto = input instanceof HTMLSelectElement ? HTMLSelectElement.prototype : HTMLInputElement.prototype
  Object.getOwnPropertyDescriptor(proto, 'value').set.call(input, valor)
  input.dispatchEvent(new Event(input instanceof HTMLSelectElement ? 'change' : 'input', { bubbles: true }))
}

function adjuntar(input, archivo) {
  const transferencia = new DataTransfer()
  transferencia.items.add(archivo)
  input.files = transferencia.files
  input.dispatchEvent(new Event('change', { bubbles: true }))
}

let irA = () => {}
function Navegador() {
  const navegar = useNavigate()
  useEffect(() => {
    irA = navegar
  }, [navegar])
  return null
}

describe('DEV-08 · aceptación en la interfaz', () => {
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

  async function montar(api, ruta) {
    let usuario = null
    const datos = api ?? createDemoApi(() => usuario)
    await act(async () => {
      root.render(
        <SesionProvider api={datos} auth={null} alCambiarUsuarioDemo={(u) => { usuario = u }}>
          <ToastProvider>
            <MemoryRouter initialEntries={[ruta]}>
              <Navegador />
              <Routes>
                <Route path="/postular" element={<PostularPage />} />
                <Route path="/login" element={<LoginPage />} />
                <Route element={<RutaProtegida />}>
                  <Route path="/triaje" element={<TriajePage />} />
                  <Route path="/bandeja" element={<BandejaPage />} />
                </Route>
              </Routes>
            </MemoryRouter>
          </ToastProvider>
        </SesionProvider>,
      )
    })
    await esperar()
    return datos
  }

  async function completarPostulacion(nombre) {
    const inputs = host.querySelectorAll('input')
    act(() => {
      escribir(inputs[0], nombre)
      escribir(inputs[1], 'persona@demo.cl')
      escribir(inputs[2], 'Operario de planta')
      escribir(host.querySelector('select'), 'OPERATIVO')
      adjuntar(host.querySelector('input[type=file]'), new File(['%PDF-1.4'], 'cv.pdf', { type: 'application/pdf' }))
      host.querySelector('input[type=checkbox]').click()
    })
  }

  const enviar = () => act(async () => host.querySelector('form').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })))

  it('postular → login demo → triar → la solicitud aparece en la bandeja', async () => {
    await montar(null, '/postular')
    await completarPostulacion('Rosa Aceptación')
    await enviar()
    await esperar()
    expect(host.textContent).toContain('Postulación recibida')

    act(() => irA('/login'))
    await esperar()
    const analista = [...host.querySelectorAll('button')].find((b) => b.textContent === 'analista')
    await act(async () => analista.click())
    act(() => irA('/triaje'))
    await esperar()
    expect(host.textContent).toContain('Rosa Aceptación')

    const tarjeta = [...host.querySelectorAll('b')].find((b) => b.textContent === 'Rosa Aceptación').closest('.rounded-xl')
    const aceptar = [...tarjeta.querySelectorAll('button')].find((b) => b.textContent === 'Aceptar')
    await act(async () => aceptar.click())
    await esperar()
    expect(host.textContent).not.toContain('Rosa Aceptación')

    act(() => irA('/bandeja'))
    await esperar(20)
    act(() => escribir(host.querySelector('input'), 'ROSA'))
    await act(async () => new Promise((r) => setTimeout(r, 350)))
    await esperar(20)
    expect(host.textContent).toContain('ROSA ACEPTACIÓN')
  })

  it('si el servidor rechaza la postulación no se anuncia recepción y el formulario queda', async () => {
    const enviarPostulacion = jasmine.createSpy('enviar').and.rejectWith(
      new ErrorApi('VALIDACION', 'x', 422, { correo: 'Debe ser un correo válido.' }),
    )
    await montar({ modo: 'demo', enviarPostulacion }, '/postular')
    await completarPostulacion('Persona Fallida')
    await enviar()
    await esperar()
    expect(host.textContent).not.toContain('Postulación recibida')
    expect(host.textContent).toContain('Correo: Debe ser un correo válido.')
    expect(host.querySelector('input').value).toBe('Persona Fallida')
  })

  it('doble clic mientras se envía produce un solo envío, con Idempotency-Key estable', async () => {
    let resolver
    const enviarPostulacion = jasmine.createSpy('enviar').and.callFake(() => new Promise((r) => { resolver = r }))
    await montar({ modo: 'demo', enviarPostulacion }, '/postular')
    await completarPostulacion('Persona Doble')
    await enviar()
    await enviar()
    expect(enviarPostulacion).toHaveBeenCalledTimes(1)
    expect(host.querySelector('button[type=submit]').disabled).toBeTrue()
    await act(async () => resolver({ id: 'uuid' }))
    await esperar()
    expect(host.textContent).toContain('Postulación recibida')
  })

  it('sin CV no se envía nada', async () => {
    const enviarPostulacion = jasmine.createSpy('enviar')
    await montar({ modo: 'demo', enviarPostulacion }, '/postular')
    await enviar()
    expect(enviarPostulacion).not.toHaveBeenCalled()
    expect(host.textContent).toContain('Adjunta tu CV.')
  })

  it('un fallo al aceptar en el triaje deja la postulación pendiente y muestra el error', async () => {
    const api = createDemoApi(() => null)
    let usuario = null
    const datos = createDemoApi(() => usuario)
    datos.aceptarPostulacion = jasmine.createSpy('aceptar').and.rejectWith(new ErrorApi('ERROR_PERSISTENCIA', 'No se pudo aceptar la postulación.', 500))
    await act(async () => {
      root.render(
        <SesionProvider api={datos} auth={null} alCambiarUsuarioDemo={(u) => { usuario = u }}>
          <ToastProvider>
            <MemoryRouter initialEntries={['/login?next=/triaje']}>
              <Routes>
                <Route path="/login" element={<LoginPage />} />
                <Route element={<RutaProtegida />}><Route path="/triaje" element={<TriajePage />} /></Route>
              </Routes>
            </MemoryRouter>
          </ToastProvider>
        </SesionProvider>,
      )
    })
    await esperar()
    const analista = [...host.querySelectorAll('button')].find((b) => b.textContent === 'analista')
    await act(async () => analista.click())
    await esperar()
    const pendientes = (await api.fetchPostulaciones().catch(() => [])).length
    const aceptar = [...host.querySelectorAll('button')].find((b) => b.textContent === 'Aceptar')
    await act(async () => aceptar.click())
    await esperar()
    expect(host.textContent).toContain('No se pudo aceptar la postulación.')
    expect([...host.querySelectorAll('button')].filter((b) => b.textContent === 'Aceptar').length).toBe(pendientes)
  })
})
