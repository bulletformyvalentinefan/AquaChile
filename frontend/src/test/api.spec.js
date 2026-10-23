import { createApi } from '../lib/api-client'
import { seedPostulaciones, seedSolicitudes } from '../lib/fixtures'
import { METRICAS_755 } from '../lib/constants'
import { crearClienteBackend, ErrorApi, construirQuery, mensajeDeError, normalizarBase } from '../lib/backend'

// Simula exclusivamente el contrato que usa api-client: la API Go, no la BD.

// Cliente simulado de la API Go: responde por ruta y registra las llamadas.
function pagina(data, page = 1, total = data.length, perPage = 100) {
  return { data, meta: { page, perPage, total, pages: Math.ceil(total / perPage) } }
}

function clienteSimulado(respuestas = {}, error = null) {
  const llamadas = []
  const get = jasmine.createSpy('get').and.callFake(async (ruta, parametros) => {
    llamadas.push({ metodo: 'GET', ruta, parametros })
    if (error) throw error
    const respuesta = respuestas[ruta]
    return respuesta === undefined ? pagina([]) : respuesta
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
    cv: new File(['%PDF-1.7 demo'], 'cv.pdf', { type: 'application/pdf' }),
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
      const { cliente, llamadas } = clienteSimulado({ '/api/solicitudes': pagina([fila]) })
      const api = createApi(cliente)

      const [solicitud] = await api.fetchSolicitudes()
      expect(llamadas[0].ruta).toBe('/api/solicitudes')
      expect(llamadas[0].parametros).toEqual({ page: 1, perPage: 100 })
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
      '/api/solicitudes': pagina([{ id: '22222222-2222-4222-8222-222222222222', estado: 'Evaluacion_Recibida', origen: 'EXTERNO' }]),
    })
    const [solicitud] = await createApi(cliente).fetchSolicitudes()
    expect(solicitud).toEqual(jasmine.objectContaining({
      nombre: '', estado: 'Evaluación Recibida', origen: 'EXTERNO',
      requiereRef: 'NO', referido: 'NO', cv: '', categoria: '', ajuste: '',
      scores: [], notas: '', evidencia: '',
    }))
  })

  it('mapea postulaciones sin exponer hashes ni referencias privadas', async () => {
    const fila = {
      id: '11111111-1111-7111-8111-111111111111', nombre_completo: 'Persona Ficticia', cargo_interes: 'Operario',
      familia_cargo: 'OPERATIVO', cv_ref: null, estado: 'RECHAZADA', motivo_rechazo: 'Motivo',
      created_at: '2026-10-01', expires_at: '2026-10-16',
    }
    const { cliente, llamadas } = clienteSimulado({ '/api/postulaciones': pagina([fila]) })

    expect(await createApi(cliente).fetchPostulaciones()).toEqual([{
      id: fila.id, nombreCompleto: 'Persona Ficticia', cargoInteres: 'Operario',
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
    const id = '11111111-1111-7111-8111-111111111111'
    const { cliente, llamadas } = clienteSimulado({ '/api/public/postulaciones': { id } })
    const resultado = await createApi(cliente).enviarPostulacion({ ...payload, trampa: '', idempotencyKey: 'reintento-demo' })

    expect(resultado).toEqual({ ok: true, id })
    expect(llamadas[0].ruta).toBe('/api/public/postulaciones')
    const cuerpo = llamadas[0].cuerpo
    expect(cuerpo instanceof FormData).toBe(true)
    expect(cuerpo.get('nombre_completo')).toBe(payload.nombreCompleto)
    expect(cuerpo.get('correo')).toBe(payload.correo)
    expect(cuerpo.get('consentimiento')).toBe('true')
    expect(cuerpo.get('cargo_interes')).toBe(payload.cargoInteres)
    expect(cuerpo.get('familia_cargo')).toBe(payload.familiaCargo)
    expect(cuerpo.get('cv')).toBe(payload.cv)
    expect(cuerpo.get('trampa')).toBe('')
    expect(cuerpo.get('idempotency_key')).toBe('reintento-demo')
  })

  it('conserva trampa y no genera una clave de idempotencia por intento', async () => {
    const { cliente, llamadas } = clienteSimulado({ '/api/public/postulaciones': { estado: 'RECIBIDA' } })
    await expectAsync(createApi(cliente).enviarPostulacion({ ...payload, trampa: 'bot' })).toBeRejectedWithError('Respuesta de postulacion invalida.')
    expect(llamadas[0].cuerpo.get('trampa')).toBe('bot')
    expect(llamadas[0].cuerpo.has('idempotency_key')).toBeFalse()
  })

  for (const respuesta of [null, {}, { estado: 'RECIBIDA' }, { id: '' }, { id: 123 }, { id: 'uuid-invalido' }]) {
    it(`rechaza envio 2xx sin UUID valido ${JSON.stringify(respuesta)}`, async () => {
      const { cliente } = clienteSimulado({ '/api/public/postulaciones': respuesta })
      await expectAsync(createApi(cliente).enviarPostulacion(payload)).toBeRejectedWithError('Respuesta de postulacion invalida.')
    })
  }

  it('exige File CV antes de enviar y propaga errores del handler', async () => {
    const { cliente } = clienteSimulado({}, new ErrorApi('ARCHIVO_INVALIDO', 'CV rechazado', 400))
    for (const cv of [undefined, null, 'cv.pdf', new Blob(['demo'])]) {
      await expectAsync(createApi(cliente).enviarPostulacion({ ...payload, cv })).toBeRejectedWithError('El CV es obligatorio.')
    }
    expect(cliente.post).not.toHaveBeenCalled()
    await expectAsync(createApi(cliente).enviarPostulacion(payload)).toBeRejectedWithError('CV rechazado')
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

describe('API · listas paginadas completas', () => {
  const filas = Array.from({ length: 205 }, (_, i) => ({
    id: `12345678-1234-7123-8123-${String(i).padStart(12, '0')}`,
    estado: 'Evaluacion_Recibida', origen: 'EXTERNO',
  }))

  for (const [metodo, ruta, datos] of [
    ['fetchSolicitudes', '/api/solicitudes', filas],
    ['fetchPostulaciones', '/api/postulaciones', filas.map(fila => ({ ...fila, estado: 'PENDIENTE' }))],
  ]) {
    it(`${metodo}: preserva UUIDs canonicos sin restringir version ni cambiar mayusculas`, async () => {
      const ids = ['12345678-1234-1123-8123-123456789ABC', '12345678-1234-5123-8123-123456789abc', '12345678-1234-7123-8123-123456789abc']
      const { cliente } = clienteSimulado({ [ruta]: pagina(ids.map(id => ({ ...datos[0], id }))) })
      expect((await createApi(cliente)[metodo]()).map(fila => fila.id)).toEqual(ids)
    })

    it(`${metodo}: respeta perPage efectivo del servidor`, async () => {
      const cliente = { get: jasmine.createSpy('get').and.callFake(async (_, { page }) => pagina(datos.slice((page - 1) * 25, page * 25), page, datos.length, 25)) }
      expect((await createApi(cliente)[metodo]()).length).toBe(205)
      expect(cliente.get).toHaveBeenCalledTimes(9)
    })

    it(`${metodo}: invalidez de una fila posterior rechaza toda la carga`, async () => {
      const cliente = { get: jasmine.createSpy('get').and.callFake(async (_, { page }) => page === 1
        ? pagina(datos.slice(0, 100), 1, 101)
        : pagina([{ ...datos[100], estado: 'DESCONOCIDO' }], 2, 101)) }
      await expectAsync(createApi(cliente)[metodo]()).toBeRejected()
      expect(cliente.get).toHaveBeenCalledTimes(2)
    })

    it(`${metodo}: carga secuencialmente mas de 100 UUIDs sin truncar ni pedir una pagina extra`, async () => {
      let activa = false
      const cliente = { get: jasmine.createSpy('get').and.callFake(async (path, { page, perPage }) => {
        expect(path).toBe(ruta)
        expect(perPage).toBe(100)
        expect(activa).toBeFalse()
        activa = true
        await Promise.resolve()
        activa = false
        return pagina(datos.slice((page - 1) * 100, page * 100), page, datos.length)
      }) }
      const resultado = await createApi(cliente)[metodo]()
      expect(resultado.map(fila => fila.id)).toEqual(datos.map(fila => fila.id))
      expect(cliente.get.calls.allArgs().map(args => args[1].page)).toEqual([1, 2, 3])
    })

    it(`${metodo}: total multiplo de 100 termina sin solicitar pagina vacia`, async () => {
      const cliente = { get: jasmine.createSpy('get').and.callFake(async (_, { page }) => pagina(datos.slice((page - 1) * 100, page * 100), page, 200)) }
      expect((await createApi(cliente)[metodo]()).length).toBe(200)
      expect(cliente.get).toHaveBeenCalledTimes(2)
    })

    it(`${metodo}: total cero con pages cero devuelve array vacio`, async () => {
      const { cliente } = clienteSimulado({ [ruta]: pagina([]) })
      expect(await createApi(cliente)[metodo]()).toEqual([])
      expect(cliente.get).toHaveBeenCalledTimes(1)
    })

    it(`${metodo}: error posterior rechaza sin devolver resultados parciales`, async () => {
      const error = new ErrorApi('ERROR_PERSISTENCIA', 'Fallo pagina dos', 500)
      const cliente = { get: jasmine.createSpy('get').and.callFake(async (_, { page }) => {
        if (page === 2) throw error
        return pagina(datos.slice(0, 100), 1, 205)
      }) }
      await expectAsync(createApi(cliente)[metodo]()).toBeRejectedWith(error)
      expect(cliente.get).toHaveBeenCalledTimes(2)
    })

    for (const respuesta of [
      pagina([], 2, 101),
      pagina(datos.slice(0, 1), 2, 101),
      pagina(datos.slice(100, 101), 1, 101),
      pagina(datos.slice(100, 101), 2, 102),
      pagina(datos.slice(100, 101), 2, 101, 50),
      { ...pagina(datos.slice(100, 101), 2, 101), meta: { page: 2, perPage: 100, total: 101, pages: 3 } },
    ]) {
      it(`${metodo}: rechaza pagina posterior inconsistente sin loop ${JSON.stringify(respuesta.meta)}`, async () => {
        const cliente = { get: jasmine.createSpy('get').and.callFake(async (_, { page }) => page === 1 ? pagina(datos.slice(0, 100), 1, 101) : respuesta) }
        await expectAsync(createApi(cliente)[metodo]()).toBeRejectedWithError('Paginacion inconsistente.')
        expect(cliente.get).toHaveBeenCalledTimes(2)
      })
    }

    for (const meta of [undefined, null, {}, { page: 1, perPage: 0, total: 0, pages: 0 },
      { page: 1, perPage: 101, total: 0, pages: 0 }, { page: 1, perPage: 100, total: -1, pages: 0 },
      { page: 1, perPage: 100, total: 1.5, pages: 1 }, { page: 1, perPage: 100, total: Infinity, pages: Infinity },
      { page: '1', perPage: 100, total: 0, pages: 0 }]) {
      it(`${metodo}: exige meta real y enteros seguros ${JSON.stringify(meta)}`, async () => {
        const { cliente } = clienteSimulado({ [ruta]: { data: [], meta } })
        await expectAsync(createApi(cliente)[metodo]()).toBeRejectedWithError('Paginacion inconsistente.')
        expect(cliente.get).toHaveBeenCalledTimes(1)
      })
    }

    for (const id of [undefined, null, 123, '', 'uuid-demo', '12345678-1234-7123-8123-zzzzzzzzzzzz']) {
      it(`${metodo}: rechaza ID invalido ${id}`, async () => {
        const { cliente } = clienteSimulado({ [ruta]: pagina([{ ...datos[0], id }]) })
        await expectAsync(createApi(cliente)[metodo]()).toBeRejectedWithError('Respuesta de lista invalida.')
      })
    }

    for (const estado of [undefined, null, '', 'DESCONOCIDO', 'toString', '__proto__']) {
      it(`${metodo}: rechaza estado desconocido ${estado}`, async () => {
        const { cliente } = clienteSimulado({ [ruta]: pagina([{ ...datos[0], estado }]) })
        await expectAsync(createApi(cliente)[metodo]()).toBeRejected()
      })
    }
  }

  for (const cambios of [{ origen: undefined }, { origen: null }, { origen: 'OTRO' }, { analista_id: 'invalido' }, { evaluador_id: 123 }]) {
    it(`rechaza origen o referencia invalida ${JSON.stringify(cambios)}`, async () => {
      const { cliente } = clienteSimulado({ '/api/solicitudes': pagina([{ ...filas[0], ...cambios }]) })
      await expectAsync(createApi(cliente).fetchSolicitudes()).toBeRejectedWithError('Respuesta de solicitud invalida.')
    })
  }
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

  it('cancela antes de pedir token o iniciar fetch', async () => {
    const controller = new AbortController()
    controller.abort()
    const token = jasmine.createSpy('token')
    await expectAsync(crearClienteBackend('http://localhost:8080', token).get('/api/me', undefined, controller.signal)).toBeRejectedWith(controller.signal.reason)
    expect(token).not.toHaveBeenCalled()
    expect(globalThis.fetch).not.toHaveBeenCalled()
  })

  it('no envia una consulta si se cancela mientras espera el token', async () => {
    const controller = new AbortController()
    let resolve
    const token = new Promise((done) => { resolve = done })
    const request = crearClienteBackend('http://localhost:8080', () => token).get('/api/me', undefined, controller.signal)
    controller.abort()
    resolve('token-demo')
    await expectAsync(request).toBeRejectedWith(controller.signal.reason)
    expect(globalThis.fetch).not.toHaveBeenCalled()
  })

  for (const method of ['get', 'post']) {
    it(`${method}: transmite cancelacion a fetch y conserva su motivo`, async () => {
      const controller = new AbortController()
      let received
      let started
      const ready = new Promise((done) => { started = done })
      globalThis.fetch = (_url, options) => new Promise((_resolve, reject) => {
        received = options.signal
        received.addEventListener('abort', () => reject(received.reason), { once: true })
        started()
      })
      const request = crearClienteBackend('http://localhost:8080', () => null)[method]('/api/me', undefined, controller.signal)
      await ready
      controller.abort()
      await expectAsync(request).toBeRejectedWith(controller.signal.reason)
      expect(received.aborted).toBeTrue()
    })
  }

  it('cancelar una lista detiene la paginacion aunque el transporte ignore la senal', async () => {
    const controller = new AbortController()
    const data = Array.from({ length: 100 }, (_, index) => ({ id: `12345678-1234-4123-8123-${String(index).padStart(12, '0')}`, estado: 'Evaluacion_Recibida', origen: 'EXTERNO' }))
    const cliente = { get: jasmine.createSpy().and.callFake(async (_path, _params, signal) => {
      expect(signal).toBe(controller.signal)
      controller.abort()
      return pagina(data, 1, 101)
    }) }
    await expectAsync(createApi(cliente).fetchSolicitudes(controller.signal)).toBeRejectedWith(controller.signal.reason)
    expect(cliente.get).toHaveBeenCalledTimes(1)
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

  for (const [error, code] of [
    [new DOMException('detalle tecnico', 'TimeoutError'), 'TIEMPO_AGOTADO'],
    [new TypeError('Failed to fetch detalle tecnico'), 'SIN_CONEXION'],
  ]) {
    it(`traduce ${code} sin revelar detalles de red`, async () => {
      globalThis.fetch = async () => { throw error }
      try {
        await crearClienteBackend('http://localhost:8080', () => null).get('/api/solicitudes')
        fail('Debio rechazar la consulta')
      } catch (captured) {
        expect(captured).toBeInstanceOf(ErrorApi)
        expect(captured.code).toBe(code)
        expect(captured.status).toBe(0)
        expect(captured.message).not.toContain('detalle tecnico')
      }
    })
  }

  it('tambien traduce un fallo de conexion al leer el cuerpo', async () => {
    globalThis.fetch = async () => ({ text: async () => { throw new TypeError('red interrumpida') } })
    await expectAsync(crearClienteBackend('http://localhost:8080', () => null).get('/api/solicitudes'))
      .toBeRejectedWithError(ErrorApi, 'No se pudo conectar con el servidor. Revisa tu conexion e intenta nuevamente.')
  })

  for (const error of [new DOMException('Cancelado', 'AbortError'), new Error('Error inesperado')]) {
    it(`conserva ${error.name} sin confundirlo con un error de conexion`, async () => {
      globalThis.fetch = async () => { throw error }
      await expectAsync(crearClienteBackend('http://localhost:8080', () => null).get('/api/solicitudes')).toBeRejectedWith(error)
    })
  }

  it('transporta el CV multipart sin fijar Content-Type ni serializar FormData', async () => {
    const id = '12345678-1234-7123-8123-123456789abc'
    let opciones
    globalThis.fetch = async (url, config) => {
      expect(url).toBe('http://localhost:8080/api/public/postulaciones')
      opciones = config
      return { ok: true, status: 201, text: async () => JSON.stringify({ id }) }
    }
    const cv = new File(['%PDF demo'], 'demo.pdf', { type: 'application/pdf' })
    const api = createApi(crearClienteBackend('http://localhost:8080', () => null))
    expect(await api.enviarPostulacion({ nombreCompleto: 'Demo', correo: 'demo@example.test', cargoInteres: 'Operario', familiaCargo: 'OPERATIVO', consentimiento: false, cv })).toEqual({ ok: true, id })
    expect(opciones.method).toBe('POST')
    expect(opciones.headers['Content-Type']).toBeUndefined()
    expect(opciones.body instanceof FormData).toBeTrue()
    expect(opciones.body.get('cv')).toBe(cv)
    expect(opciones.body.get('consentimiento')).toBe('false')
    expect(opciones.body.get('trampa')).toBe('')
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
