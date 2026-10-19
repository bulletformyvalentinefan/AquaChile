import { createApi, cuerpoCambios, formularioSolicitud, mapEvaluacion, mapPostulacion, mapSolicitud, parametrosFiltro } from '../lib/api-client'
import { crearClienteBackend, ErrorApi, construirQuery, mensajeDeError, normalizarBase } from '../lib/backend'

// Simula exclusivamente el contrato que usa api-client: la API Go, no la BD.

const UUID_A = '11111111-1111-4111-8111-111111111111'
const UUID_B = '22222222-2222-4222-8222-222222222222'

// Cliente simulado de la API Go: responde por "MÉTODO ruta" y registra las llamadas.
function clienteSimulado(respuestas = {}, error = null) {
  const llamadas = []
  const responder = (metodo) => jasmine.createSpy(metodo).and.callFake(async (ruta, a, b) => {
    llamadas.push({ metodo, ruta, a, b })
    if (error) throw error
    const respuesta = respuestas[`${metodo} ${ruta}`]
    return respuesta === undefined ? { data: [] } : respuesta
  })
  return {
    llamadas,
    cliente: {
      get: responder('GET'), post: responder('POST'), put: responder('PUT'),
      patch: responder('PATCH'), del: responder('DELETE'), descargar: responder('DESCARGAR'),
    },
  }
}

const filtroBase = { q: '', familia: '', estado: '', reclutador: '', categoria: '', page: 1, perPage: 25 }

function filaSolicitud(extra = {}) {
  return {
    id: UUID_A, version: 3, nombre: 'Persona Ficticia', reclutador: 'Reclutador',
    analista_id: UUID_B, analista_nombre: 'Ana Analista', evaluador_id: null, evaluador_nombre: '',
    origen: 'INTERNO', familia: 'OPERATIVO', cargo: 'Operario', ubicacion: 'Planta', ceco: '40120',
    requiere_referencias: true, referido: true, aspectos: 'Aspectos', documento_ref: 'doc-uuid',
    estado: 'Entrevista_Agendada', fecha_solicitud: '2026-10-01', fecha_entrevista: '2026-10-02T15:00:00Z',
    fecha_envio: '2026-10-03', categoria: 'Recomendado', ajuste: 'ALTO', ...extra,
  }
}

describe('API · mapeo del contrato de la API Go', () => {
  const estados = {
    Evaluacion_Recibida: 'Evaluación Recibida', Entrevista_Agendada: 'Entrevista Agendada',
    Entrevista_Realizada: 'Entrevista Realizada', Informe_Enviado: 'Informe enviado',
  }
  for (const [estado, etiqueta] of Object.entries(estados)) {
    it(`mapea el estado ${estado} conservando UUID y versión`, () => {
      const solicitud = mapSolicitud(filaSolicitud({ estado }))
      expect(solicitud.estado).toBe(etiqueta)
      expect(solicitud.id).toBe(UUID_A)
      expect(solicitud.version).toBe(3)
    })
  }

  it('mapea todos los campos de la solicitud', () => {
    expect(mapSolicitud(filaSolicitud())).toEqual({
      id: UUID_A, version: 3, nombre: 'Persona Ficticia', reclutador: 'Reclutador', analistaId: UUID_B,
      analista: 'Ana Analista', evaluadorId: '', evaluador: '', origen: 'INTERNO', familia: 'OPERATIVO',
      cargo: 'Operario', ubicacion: 'Planta', requiereRef: 'SÍ', ceco: '40120', cv: 'doc-uuid', aspectos: 'Aspectos',
      referido: 'SÍ', mes: '2026-10', fechaSol: '2026-10-01', fechaEntrev: '2026-10-02T15:00:00Z',
      fechaEnvio: '2026-10-03', categoria: 'Recomendado', ajuste: 'ALTO', estado: 'Entrevista Agendada',
    })
  })

  it('no inventa valores con campos nulos o desconocidos', () => {
    const solicitud = mapSolicitud({ id: UUID_B, estado: 'otro', categoria: 'Excelente', ajuste: 'MUCHO' })
    expect(solicitud).toEqual(jasmine.objectContaining({
      nombre: '', estado: 'Evaluación Recibida', origen: 'EXTERNO', version: 1,
      requiereRef: 'NO', referido: 'NO', cv: '', categoria: '', ajuste: '', mes: '', fechaEnvio: '',
    }))
  })

  it('mapea postulaciones sin exponer hashes y con la alerta SLA', () => {
    expect(mapPostulacion({
      id: UUID_A, nombre_completo: 'Persona', cargo_interes: 'Operario', familia_cargo: 'OPERATIVO',
      cv_ref: null, estado: 'RECHAZADA', motivo_rechazo: 'Motivo', created_at: '2026-10-01', expires_at: '2026-10-16', sla_vencido: true,
    })).toEqual({
      id: UUID_A, nombreCompleto: 'Persona', cargoInteres: 'Operario', familiaCargo: 'OPERATIVO', estado: 'RECHAZADA',
      motivoRechazo: 'Motivo', createdAt: '2026-10-01', expiresAt: '2026-10-16', correoHash: '', ipHash: '',
      cvRef: null, decidedBy: '', decidedAt: '', slaVencido: true,
    })
    expect(mapPostulacion({ id: UUID_A, estado: 'RARO' }).estado).toBe('PENDIENTE')
  })

  it('mapea la evaluación y descarta valores fuera de catálogo', () => {
    const evaluacion = mapEvaluacion({
      notas: 'n', competencias: [{ competencia: 'Comunicación', puntaje: '4' }], sintesis: 's',
      ajuste: 'ALTO', categoria: 'No recomendado', estado: 'aprobada', updated_at: '2026-10-01T00:00:00Z',
    })
    expect(evaluacion.competencias).toEqual([{ competencia: 'Comunicación', puntaje: 4 }])
    expect(evaluacion.estado).toBe('aprobada')
    expect(evaluacion.categoria).toBe('No recomendado')
    const vacia = mapEvaluacion({ ajuste: 'x', categoria: 'y', estado: 'otro' })
    expect(vacia).toEqual(jasmine.objectContaining({ competencias: [], ajuste: '', categoria: '', estado: 'borrador', notas: '' }))
  })

  it('traduce filtros de la interfaz a la API', () => {
    expect(parametrosFiltro({ ...filtroBase, q: '  ana ', estado: 'Informe enviado', categoria: '__empty' }))
      .toEqual({ q: 'ana', familia: '', estado: 'Informe_Enviado', reclutador: '', categoria: '__vacia', page: 1, perPage: 25 })
    expect(parametrosFiltro({ ...filtroBase, estado: 'raro' }).estado).toBe('raro')
  })

  it('arma el PATCH solo con los campos cambiados y la versión leída', () => {
    expect(cuerpoCambios(4, { cargo: 'X', fechaEntrevista: '', evaluadorId: UUID_B })).toEqual({
      version: 4, cargo: 'X', fecha_entrevista: '', evaluador_id: UUID_B,
    })
    expect(cuerpoCambios(1, { reclutador: 'R', familia: 'F', ubicacion: 'U', ceco: 'C', aspectos: 'A' }))
      .toEqual({ version: 1, reclutador: 'R', familia: 'F', ubicacion: 'U', ceco: 'C', aspectos: 'A' })
  })

  it('arma el multipart de la solicitud con los 12 campos y los dos archivos', () => {
    const cv = new File(['%PDF'], 'cv.pdf', { type: 'application/pdf' })
    const descriptor = new File(['%PDF'], 'desc.pdf', { type: 'application/pdf' })
    const cuerpo = formularioSolicitud({
      reclutador: 'R', nombre: 'N', origen: 'EXTERNO', familia: 'F', cargo: 'C', ubicacion: 'U',
      requiereRef: 'SÍ', ceco: '1', aspectos: '', referido: 'NO', cv, descriptor,
    })
    expect(cuerpo.get('requiere_referencias')).toBe('true')
    expect(cuerpo.get('referido')).toBe('false')
    expect(cuerpo.get('cv').name).toBe('cv.pdf')
    expect(cuerpo.get('descriptor').name).toBe('desc.pdf')
    const sinArchivos = formularioSolicitud({ reclutador: '', nombre: '', origen: '', familia: '', cargo: '', ubicacion: '', requiereRef: 'NO', ceco: '', aspectos: '', referido: 'SÍ', cv: null, descriptor: null })
    expect(sinArchivos.get('cv')).toBeNull()
    expect(sinArchivos.get('referido')).toBe('true')
  })
})

describe('API · operaciones contra la API Go (sin red)', () => {
  it('listarSolicitudes usa la paginación del servidor y una lista vacía queda vacía', async () => {
    const { cliente, llamadas } = clienteSimulado({
      'GET /api/solicitudes': { data: [filaSolicitud()], meta: { page: 2, perPage: 1, total: 5, pages: 5 } },
    })
    const pagina = await createApi(cliente).listarSolicitudes({ ...filtroBase, page: 2, perPage: 1 })
    expect(pagina.total).toBe(5)
    expect(pagina.pages).toBe(5)
    expect(pagina.items[0].id).toBe(UUID_A)
    expect(llamadas[0].a.page).toBe(2)

    const vacio = clienteSimulado()
    expect(await createApi(vacio.cliente).listarSolicitudes(filtroBase)).toEqual({ items: [], total: 0, page: 1, pages: 1 })
  })

  it('todasLasSolicitudes recorre todas las páginas del servidor', async () => {
    let pagina = 0
    const cliente = {
      get: jasmine.createSpy('get').and.callFake(async () => {
        pagina++
        return { data: [filaSolicitud({ id: `id-${pagina}` })], meta: { page: pagina, perPage: 100, total: 3, pages: 3 } }
      }),
    }
    const todas = await createApi(cliente).todasLasSolicitudes()
    expect(todas.map((s) => s.id)).toEqual(['id-1', 'id-2', 'id-3'])
    expect(cliente.get).toHaveBeenCalledTimes(3)
  })

  it('no oculta el error del servidor ni lo cambia por datos de demostración', async () => {
    const { cliente } = clienteSimulado({}, new ErrorApi('SIN_PERMISOS', 'No autorizado', 403))
    const api = createApi(cliente)
    await expectAsync(api.listarSolicitudes(filtroBase)).toBeRejectedWithError('No autorizado')
    await expectAsync(api.fetchPostulaciones()).toBeRejectedWithError('No autorizado')
    await expectAsync(api.fetchMetricas()).toBeRejectedWithError('No autorizado')
  })

  it('las mutaciones llaman al endpoint correcto con el cuerpo del contrato', async () => {
    const { cliente, llamadas } = clienteSimulado({
      [`PATCH /api/solicitudes/${UUID_A}`]: { data: filaSolicitud({ version: 4 }) },
      [`POST /api/solicitudes/${UUID_A}/transicion`]: { data: filaSolicitud({ estado: 'Entrevista_Realizada' }) },
      [`POST /api/postulaciones/${UUID_B}/aceptar`]: { data: filaSolicitud() },
      [`POST /api/solicitudes/${UUID_A}/evaluacion/aprobar`]: { data: filaSolicitud({ estado: 'Informe_Enviado' }) },
      'POST /api/solicitudes': { data: filaSolicitud() },
    })
    const api = createApi(cliente)

    expect((await api.actualizarSolicitud(UUID_A, 3, { cargo: 'Nuevo' })).version).toBe(4)
    expect(llamadas.at(-1).a).toEqual({ version: 3, cargo: 'Nuevo' })

    expect((await api.transicionar(UUID_A, 'Entrevista Realizada', 4)).estado).toBe('Entrevista Realizada')
    expect(llamadas.at(-1).a).toEqual({ destino: 'Entrevista_Realizada', version: 4 })

    await api.eliminarSolicitud(UUID_A, 'duplicada')
    expect(llamadas.at(-1)).toEqual(jasmine.objectContaining({ metodo: 'DELETE', ruta: `/api/solicitudes/${UUID_A}`, a: { motivo: 'duplicada' } }))

    expect((await api.aceptarPostulacion(UUID_B)).id).toBe(UUID_A)
    await api.rechazarPostulacion(UUID_B, 'Duplicada')
    expect(llamadas.at(-1)).toEqual(jasmine.objectContaining({ ruta: `/api/postulaciones/${UUID_B}/rechazar`, a: { motivo: 'Duplicada' } }))

    expect((await api.aprobarEvaluacion(UUID_A, 'Recomendado', 'ALTO')).estado).toBe('Informe enviado')
    expect(llamadas.at(-1).a).toEqual({ categoria: 'Recomendado', ajuste: 'ALTO' })

    const creada = await api.crearSolicitud({ reclutador: 'R', nombre: 'N', origen: 'EXTERNO', familia: 'F', cargo: 'C', ubicacion: 'U', requiereRef: 'NO', ceco: '1', aspectos: '', referido: '', cv: null, descriptor: null })
    expect(creada.id).toBe(UUID_A)
    expect(llamadas.at(-1).a instanceof FormData).toBeTrue()
  })

  it('evaluación: null sin borrador y PUT con updated_at para detectar conflictos', async () => {
    const { cliente, llamadas } = clienteSimulado({
      [`GET /api/solicitudes/${UUID_A}/evaluacion`]: { data: null },
      [`PUT /api/solicitudes/${UUID_A}/evaluacion`]: { data: { notas: 'n', updated_at: 't2' } },
    })
    const api = createApi(cliente)
    expect(await api.obtenerEvaluacion(UUID_A)).toBeNull()
    const borrador = { notas: 'n', competencias: [], evidencia: '', sintesis: '', fortalezas: '', brechas: '', ajuste: '', categoria: '', estado: 'borrador', updatedAt: 't1' }
    expect((await api.guardarEvaluacion(UUID_A, borrador)).updatedAt).toBe('t2')
    expect(llamadas.at(-1).a.updated_at).toBe('t1')
    expect(llamadas.at(-1).a.categoria).toBeUndefined()
  })

  it('documentos, CSV, catálogos, auditoría y notificaciones', async () => {
    const blob = new Blob(['x'])
    const { cliente, llamadas } = clienteSimulado({
      [`GET /api/solicitudes/${UUID_A}/documentos`]: { data: [{ id: 'd1', tipo: 'cv', nombre: 'cv.pdf', mime: 'application/pdf', bytes: 10, created_at: 't' }] },
      'DESCARGAR /api/documentos/d1/download': blob,
      'DESCARGAR /api/solicitudes/export.csv': blob,
      'GET /api/catalogos': { data: { familias: ['F'], evaluadores: [{ id: UUID_B, nombre: 'Eva' }] } },
      'GET /api/eventos': { data: [{ id: 1, actor: 'Ana', entidad: 'solicitud', accion: 'crear', solicitud_id: UUID_A, from_estado: '', to_estado: 'X', created_at: 't' }] },
      'GET /api/notificaciones': { data: [{ id: 'n1', tipo: 'asignacion', texto: 'Hola', solicitud_id: null, leida: false, created_at: 't' }] },
    })
    const api = createApi(cliente)
    expect(await api.listarDocumentos(UUID_A)).toEqual([{ id: 'd1', tipo: 'cv', nombre: 'cv.pdf', mime: 'application/pdf', bytes: 10, createdAt: 't' }])
    expect(await api.descargarDocumento('d1')).toBe(blob)
    expect(await api.exportarCSV({ ...filtroBase, estado: 'Informe enviado' })).toBe(blob)
    expect(llamadas.at(-1).a).toEqual({ q: '', familia: '', estado: 'Informe_Enviado', reclutador: '', categoria: '' })
    const catalogos = await api.fetchCatalogos()
    expect(catalogos.familias).toEqual(['F'])
    expect(catalogos.motivos).toEqual([])
    expect(catalogos.evaluadores[0].nombre).toBe('Eva')
    expect((await api.listarEventos())[0]).toEqual({ id: 1, actor: 'Ana', entidad: 'solicitud', accion: 'crear', solicitudId: UUID_A, fromEstado: '', toEstado: 'X', createdAt: 't' })
    expect((await api.listarNotificaciones())[0]).toEqual({ id: 'n1', tipo: 'asignacion', texto: 'Hola', solicitudId: null, leida: false, createdAt: 't' })
    await api.leerNotificacion('n1')
    expect(llamadas.at(-1).ruta).toBe('/api/notificaciones/n1/leer')
    await api.leerTodasNotificaciones()
    expect(llamadas.at(-1).ruta).toBe('/api/notificaciones/leer-todas')
  })

  it('me() conserva los permisos del servidor y tolera su ausencia', async () => {
    const { cliente } = clienteSimulado({ 'GET /api/me': { id: UUID_A, rol: 'analista', permisos: ['solicitud:crear'] } })
    expect((await createApi(cliente).me()).permisos).toEqual(['solicitud:crear'])
    const sinPermisos = clienteSimulado({ 'GET /api/me': { id: UUID_A, rol: 'analista' } })
    expect((await createApi(sinPermisos.cliente).me()).permisos).toEqual([])
  })

  it('las métricas vienen del servidor y sin datos se informa el error (no 755)', async () => {
    const metricas = { total: 2, por_categoria: [], por_familia_origen: [], por_reclutador: [], por_mes: [], timing_promedio_dias: 1.5 }
    const { cliente } = clienteSimulado({ 'GET /api/metricas': { data: metricas } })
    expect(await createApi(cliente).fetchMetricas()).toEqual(metricas)
    const vacio = clienteSimulado({ 'GET /api/metricas': {} })
    await expectAsync(createApi(vacio.cliente).fetchMetricas()).toBeRejectedWithError(/no devolvió métricas/)
  })

  it('envía la postulación como multipart con Idempotency-Key y exige confirmación', async () => {
    const { cliente, llamadas } = clienteSimulado({ 'POST /api/public/postulaciones': { id: UUID_A } })
    const cv = new File(['%PDF'], 'cv.pdf', { type: 'application/pdf' })
    const envio = { nombreCompleto: 'Persona', correo: 'p@demo.cl', cargoInteres: 'Operario', familiaCargo: 'OPERATIVO', consentimiento: true, cv, idempotencyKey: 'clave-1' }
    expect(await createApi(cliente).enviarPostulacion(envio)).toEqual({ id: UUID_A })
    const cuerpo = llamadas[0].a
    expect(cuerpo.get('cargo_interes')).toBe('Operario')
    expect(cuerpo.get('consentimiento')).toBe('true')
    expect(cuerpo.get('cv').name).toBe('cv.pdf')
    expect(llamadas[0].b).toEqual({ cabeceras: { 'Idempotency-Key': 'clave-1' } })

    // Una respuesta sin id (p. ej. el 202 del honeypot) no es una recepción confirmada.
    const sinId = clienteSimulado({ 'POST /api/public/postulaciones': { estado: 'RECIBIDA' } })
    await expectAsync(createApi(sinId.cliente).enviarPostulacion({ ...envio, consentimiento: false })).toBeRejectedWithError(/no confirmó/)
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

  const ok = (cuerpo) => ({ ok: true, status: 200, text: async () => (cuerpo === undefined ? '' : JSON.stringify(cuerpo)), blob: async () => new Blob(['csv']) })

  it('normaliza la base URL y construye la query', () => {
    expect(normalizarBase('http://localhost:8080/')).toBe('http://localhost:8080')
    expect(construirQuery({ page: 1, perPage: 25, vacio: '', nulo: null, indefinido: undefined })).toBe('?page=1&perPage=25')
    expect(construirQuery()).toBe('')
  })

  it('extrae código, mensaje y errores por campo del sobre de error', () => {
    expect(mensajeDeError({ error: { code: 'VALIDACION', message: 'Datos' }, campos: { cv: 'Falta' } }, 422))
      .toEqual({ codigo: 'VALIDACION', mensaje: 'Datos', campos: { cv: 'Falta' } })
    expect(mensajeDeError({ error: { code: 'SIN_PERMISOS', message: 'No autorizado' } }, 403).campos).toEqual({})
    expect(mensajeDeError(null, 500).codigo).toBe('ERROR_API')
    expect(mensajeDeError({ error: { code: 1 } }, 500).mensaje).toContain('500')
  })

  it('envía el token de sesión y devuelve el cuerpo', async () => {
    const llamadas = []
    globalThis.fetch = async (url, opciones) => {
      llamadas.push({ url, opciones })
      return ok({ data: [{ id: 'uno' }] })
    }
    const cliente = crearClienteBackend('http://localhost:8080', () => 'token-demo')
    expect(await cliente.get('/api/solicitudes', { perPage: 5 })).toEqual({ data: [{ id: 'uno' }] })
    expect(llamadas[0].url).toBe('http://localhost:8080/api/solicitudes?perPage=5')
    expect(llamadas[0].opciones.headers.Authorization).toBe('Bearer token-demo')
  })

  it('PUT, PATCH y DELETE envían JSON; POST con FormData no fija Content-Type', async () => {
    const llamadas = []
    globalThis.fetch = async (url, opciones) => {
      llamadas.push({ url, opciones })
      return ok(undefined)
    }
    const cliente = crearClienteBackend('http://api', async () => 't')
    expect(await cliente.put('/a', { x: 1 })).toBeNull()
    await cliente.patch('/b', { y: 2 })
    await cliente.del('/c', { motivo: 'm' })
    await cliente.post('/d', new FormData(), { cabeceras: { 'Idempotency-Key': 'k' } })
    expect(llamadas.map((l) => l.opciones.method)).toEqual(['PUT', 'PATCH', 'DELETE', 'POST'])
    expect(llamadas[0].opciones.headers['Content-Type']).toBe('application/json')
    expect(llamadas[2].opciones.body).toBe('{"motivo":"m"}')
    expect(llamadas[3].opciones.headers['Content-Type']).toBeUndefined()
    expect(llamadas[3].opciones.headers['Idempotency-Key']).toBe('k')
  })

  it('descargar devuelve el Blob autenticado', async () => {
    globalThis.fetch = async () => ok(undefined)
    const blob = await crearClienteBackend('http://api', () => null).descargar('/x.csv')
    expect(await blob.text()).toBe('csv')
  })

  it('convierte una respuesta de error en ErrorApi con código y campos', async () => {
    globalThis.fetch = async () => ({
      ok: false, status: 422, text: async () => JSON.stringify({ error: { code: 'VALIDACION', message: 'Datos' }, campos: { cv: 'Falta' } }),
    })
    const error = await crearClienteBackend('http://api', () => null).get('/x').catch((e) => e)
    expect(error).toBeInstanceOf(ErrorApi)
    expect(error.code).toBe('VALIDACION')
    expect(error.status).toBe(422)
    expect(error.campos).toEqual({ cv: 'Falta' })
  })

  it('un error con cuerpo no JSON conserva el estado HTTP', async () => {
    globalThis.fetch = async () => ({ ok: false, status: 502, text: async () => '<html>' })
    const error = await crearClienteBackend('http://api', () => null).get('/x').catch((e) => e)
    expect(error.code).toBe('ERROR_API')
    expect(error.status).toBe(502)
  })

  it('una caída de red es SIN_CONEXION y no un éxito', async () => {
    globalThis.fetch = async () => {
      throw new TypeError('Failed to fetch')
    }
    const error = await crearClienteBackend('http://api', () => null).post('/x', {}).catch((e) => e)
    expect(error.code).toBe('SIN_CONEXION')
    expect(error.status).toBe(0)
  })

  it('una respuesta 200 que no es JSON se informa como inválida', async () => {
    globalThis.fetch = async () => ({ ok: true, status: 200, text: async () => 'no-json' })
    const error = await crearClienteBackend('http://api', () => null).get('/x').catch((e) => e)
    expect(error.code).toBe('RESPUESTA_INVALIDA')
  })

  it('no envía Authorization cuando no hay sesión', async () => {
    const llamadas = []
    globalThis.fetch = async (url, opciones) => {
      llamadas.push({ url, opciones })
      return ok({ data: [] })
    }
    await crearClienteBackend('http://localhost:8080', () => null).get('/api/public/familias')
    expect(llamadas[0].opciones.headers.Authorization).toBeUndefined()
  })
})
