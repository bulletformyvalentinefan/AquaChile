import { createApi } from '../lib/api-client'
import { seedPostulaciones, seedSolicitudes } from '../lib/fixtures'
import { METRICAS_755 } from '../lib/constants'
import { crearClienteBackend, ErrorApi, construirQuery, mensajeDeError, normalizarBase } from '../lib/backend'

// Simula exclusivamente el contrato que usa api-client: la API Go, no la BD.

// Cliente simulado de la API Go: responde por ruta y registra las llamadas.
function clienteSimulado(respuestas = {}, error = null) {
  const llamadas = []
  const get = jasmine.createSpy('get').and.callFake(async (ruta, parametros) => {
    llamadas.push({ metodo: 'GET', ruta, parametros })
    if (error) throw error
    const respuesta = respuestas[ruta]
    return respuesta === undefined ? { data: [] } : respuesta
  })
  const post = jasmine.createSpy('post').and.callFake(async (ruta, cuerpo) => {
    llamadas.push({ metodo: 'POST', ruta, cuerpo })
    if (error) throw error
    const respuesta = respuestas[ruta]
    return respuesta === undefined ? {} : respuesta
  })
  return { llamadas, cliente: { get, post } }
}

describe('API · contrato con la API Go y modo fixtures (sin red)', () => {
  const payload = {
    nombreCompleto: 'Persona Ficticia', correo: 'persona@demo.cl',
    cargoInteres: 'OPERARIO', familiaCargo: 'OPERATIVO', consentimiento: true,
  }

  it('los fixtures son reproducibles e independientes entre llamadas', () => {
    const first = seedSolicitudes()
    first[0].nombre = 'Modificado'
    const second = seedSolicitudes()
    expect(second).toEqual(seedSolicitudes())
    expect(second[0].nombre).toBe('FELIPE ANDRADE')
  })

  it('sin cliente devuelve fixtures y métricas, y simula el envío', async () => {
    const api = createApi(null)
    expect(await api.fetchSolicitudes()).toEqual(seedSolicitudes())
    expect(await api.fetchPostulaciones()).toEqual(seedPostulaciones())
    expect(await api.fetchMetricas()).toEqual(METRICAS_755)
    expect(await api.enviarPostulacion(payload)).toEqual({ ok: true })
  })

  const estados = {
    Evaluacion_Recibida: 'Evaluación Recibida', Entrevista_Agendada: 'Entrevista Agendada',
    Entrevista_Realizada: 'Entrevista Realizada', Informe_Enviado: 'Informe enviado',
  }
  for (const [estado, etiqueta] of Object.entries(estados)) {
    it(`mapea el estado ${estado} y los campos de una solicitud`, async () => {
      const fila = {
        id: '11111111-1111-4111-8111-111111111111', nombre: 'Persona Ficticia',
        reclutador: 'Reclutador', analista_id: '22222222-2222-4222-8222-222222222222',
        evaluador_id: null, origen: 'INTERNO', familia: 'OPERATIVO', cargo: 'Operario',
        ubicacion: 'Planta', unidad: '', ceco: '40120', requiere_referencias: true,
        referido: true, aspectos: 'Aspectos', documento_ref: 'demo.pdf', estado,
        fecha_solicitud: '2026-10-01', fecha_entrevista: '2026-10-02',
        fecha_envio: '2026-10-03', categoria: 'Recomendado', ajuste: 'ALTO',
      }
      const { cliente, llamadas } = clienteSimulado({ '/api/solicitudes': { data: [fila] } })
      const api = createApi(cliente)

      const [solicitud] = await api.fetchSolicitudes()
      expect(llamadas[0].ruta).toBe('/api/solicitudes')
      expect(llamadas[0].parametros).toEqual({ perPage: 100 })
      expect(solicitud).toEqual(jasmine.objectContaining({
        nombre: 'Persona Ficticia', estado: etiqueta, origen: 'INTERNO',
        requiereRef: 'SÍ', referido: 'SÍ', categoria: 'Recomendado', ajuste: 'ALTO', cv: 'demo.pdf',
        familia: 'OPERATIVO', cargo: 'Operario', analista: '22222222-2222-4222-8222-222222222222',
        reclutador: 'Reclutador',
      }))
      expect(solicitud.id).toBe('11111111-1111-4111-8111-111111111111')
    })
  }

  it('mapea una solicitud con campos nulos sin inventar valores', async () => {
    const { cliente } = clienteSimulado({
      '/api/solicitudes': { data: [{ id: '22222222-2222-4222-8222-222222222222' }] },
    })
    const [solicitud] = await createApi(cliente).fetchSolicitudes()
    expect(solicitud).toEqual(jasmine.objectContaining({
      nombre: '', estado: 'Evaluación Recibida', origen: 'EXTERNO',
      requiereRef: 'NO', referido: 'NO', cv: '', categoria: '', ajuste: '',
    }))
  })

  it('mapea postulaciones sin exponer hashes ni referencias privadas', async () => {
    const fila = {
      id: 'uuid-demo', nombre_completo: 'Persona Ficticia', cargo_interes: 'Operario',
      familia_cargo: 'OPERATIVO', cv_ref: null, estado: 'RECHAZADA', motivo_rechazo: 'Motivo',
      created_at: '2026-10-01', expires_at: '2026-10-16',
    }
    const { cliente, llamadas } = clienteSimulado({ '/api/postulaciones': { data: [fila] } })

    expect(await createApi(cliente).fetchPostulaciones()).toEqual([{
      id: 'uuid-demo', nombreCompleto: 'Persona Ficticia', cargoInteres: 'Operario',
      familiaCargo: 'OPERATIVO', estado: 'RECHAZADA', motivoRechazo: 'Motivo',
      createdAt: '2026-10-01', expiresAt: '2026-10-16', correoHash: '', ipHash: '',
      cvRef: null, decidedBy: '', decidedAt: '',
    }])
    expect(llamadas[0].ruta).toBe('/api/postulaciones')
  })

  for (const metodo of ['fetchSolicitudes', 'fetchPostulaciones']) {
    it(`${metodo}: una respuesta vacía no se reemplaza por fixtures`, async () => {
      const { cliente } = clienteSimulado()
      expect(await createApi(cliente)[metodo]()).toEqual([])
    })

    it(`${metodo}: no oculta el error del servidor`, async () => {
      const { cliente } = clienteSimulado({}, new ErrorApi('SIN_PERMISOS', 'No autorizado', 403))
      await expectAsync(createApi(cliente)[metodo]()).toBeRejectedWithError('No autorizado')
    })
  }

  it('envía la postulación como multipart al endpoint público', async () => {
    const { cliente, llamadas } = clienteSimulado({ '/api/public/postulaciones': { id: 'uuid-nuevo' } })
    const resultado = await createApi(cliente).enviarPostulacion(payload)

    expect(resultado).toEqual({ ok: true, id: 'uuid-nuevo' })
    expect(llamadas[0].ruta).toBe('/api/public/postulaciones')
    const cuerpo = llamadas[0].cuerpo
    expect(cuerpo instanceof FormData).toBe(true)
    expect(cuerpo.get('nombre_completo')).toBe(payload.nombreCompleto)
    expect(cuerpo.get('correo')).toBe(payload.correo)
    expect(cuerpo.get('consentimiento')).toBe('true')
  })

  it('lee las métricas reales de la API cuando hay cliente', async () => {
    const metricas = {
      total: 2, por_categoria: [{ categoria: 'Recomendado', cantidad: 2 }],
      por_familia_origen: [], por_reclutador: [], por_mes: [], timing_promedio_dias: 1.5,
    }
    const { cliente, llamadas } = clienteSimulado({ '/api/metricas': { data: metricas } })
    expect(await createApi(cliente).fetchMetricas()).toEqual(metricas)
    expect(llamadas[0].ruta).toBe('/api/metricas')
  })

  for (const respuesta of [null, {}, { data: null }, { data: {} }, { data: [null] }, { data: [{ id: 123 }] }]) {
    it(`rechaza listas invalidas ${JSON.stringify(respuesta)}`, async () => {
      const { cliente } = clienteSimulado({ '/api/solicitudes': respuesta, '/api/postulaciones': respuesta })
      await expectAsync(createApi(cliente).fetchSolicitudes()).toBeRejectedWithError('Respuesta de lista invalida.')
      await expectAsync(createApi(cliente).fetchPostulaciones()).toBeRejectedWithError('Respuesta de lista invalida.')
    })
  }
  for (const data of [undefined, null, {}, { total: 2 }, { total: -1, por_categoria: [], por_familia_origen: [], por_reclutador: [], por_mes: [], timing_promedio_dias: null }]) {
    it(`rechaza metricas invalidas sin fallback ${JSON.stringify(data)}`, async () => {
      const { cliente } = clienteSimulado({ '/api/metricas': { data } })
      await expectAsync(createApi(cliente).fetchMetricas()).toBeRejectedWithError('Respuesta de metricas invalida.')
    })
  }
  it('valida perfil plano y conserva UUID y permisos del backend', async () => {
    const perfil = { id: '11111111-1111-4111-8111-111111111111', email: 'demo@example.test', nombre: 'Demo', rol: 'analista', permisos: ['postulacion:aceptar'] }
    const { cliente } = clienteSimulado({ '/api/me': perfil })
    expect(await createApi(cliente).fetchPerfil()).toEqual(perfil)
    for (const bad of [null, {}, { data: perfil }, { ...perfil, rol: 'desconocido' }, { ...perfil, permisos: [1] }, { ...perfil, id: 1 }]) {
      cliente.get.and.resolveTo(bad)
      await expectAsync(createApi(cliente).fetchPerfil()).toBeRejectedWithError('Respuesta de perfil invalida.')
    }
    await expectAsync(createApi(null).fetchPerfil()).toBeRejected()
  })
})

describe('BACKEND · cliente HTTP de la API Go', () => {
  // setup.js ya espía fetch en cada prueba; aquí se reemplaza la implementación
  // para poder comprobar qué envía el cliente.
  let fetchOriginal
  beforeEach(() => {
    fetchOriginal = globalThis.fetch
  })
  afterEach(() => {
    globalThis.fetch = fetchOriginal
  })

  it('normaliza la base URL y construye la query', () => {
    expect(normalizarBase('http://localhost:8080/')).toBe('http://localhost:8080')
    expect(construirQuery({ page: 1, perPage: 25, vacio: '', nulo: null, indefinido: undefined })).toBe('?page=1&perPage=25')
    expect(construirQuery()).toBe('')
  })

  it('extrae el código y el mensaje del sobre de error', () => {
    const erro = mensajeDeError({ error: { code: 'SIN_PERMISOS', message: 'No autorizado' } }, 403)
    expect(erro).toEqual({ codigo: 'SIN_PERMISOS', mensaje: 'No autorizado' })
    const generico = mensajeDeError(null, 500)
    expect(generico.codigo).toBe('ERROR_API')
  })

  it('envía el token de sesión y devuelve el cuerpo', async () => {
    const llamadas = []
    globalThis.fetch = async (url, opciones) => {
      llamadas.push({ url, opciones })
      return { ok: true, status: 200, text: async () => JSON.stringify({ data: [{ id: 'uno' }] }) }
    }
    const cliente = crearClienteBackend('http://localhost:8080', () => 'token-demo')

    const cuerpo = await cliente.get('/api/solicitudes', { perPage: 5 })
    expect(cuerpo).toEqual({ data: [{ id: 'uno' }] })
    expect(llamadas.length).toBe(1)
    expect(llamadas[0].url).toBe('http://localhost:8080/api/solicitudes?perPage=5')
    expect(llamadas[0].opciones.headers.Authorization).toBe('Bearer token-demo')
  })

  it('convierte una respuesta de error en ErrorApi con su código', async () => {
    globalThis.fetch = async () => ({
      ok: false, status: 403, text: async () => JSON.stringify({ error: { code: 'SIN_PERMISOS', message: 'No autorizado' } }),
    })
    const cliente = crearClienteBackend('http://localhost:8080', () => null)

    let capturado = null
    try {
      await cliente.get('/api/solicitudes')
    } catch (error) {
      capturado = error
    }
    expect(capturado).toBeInstanceOf(ErrorApi)
    expect(capturado.code).toBe('SIN_PERMISOS')
    expect(capturado.status).toBe(403)
    expect(capturado.message).toBe('No autorizado')
  })

  it('no envía Authorization cuando no hay sesión', async () => {
    const llamadas = []
    globalThis.fetch = async (url, opciones) => {
      llamadas.push({ url, opciones })
      return { ok: true, status: 200, text: async () => JSON.stringify({ data: [] }) }
    }
    const cliente = crearClienteBackend('http://localhost:8080', () => null)

    await cliente.get('/api/public/familias')
    expect(llamadas[0].opciones.headers.Authorization).toBeUndefined()
  })
})
