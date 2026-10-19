// DEV-02 · el estado solo cambia con la confirmación del servidor.
import { crearAcciones, erroresDeEnvio, ErrorOperacion, textoError } from '../lib/acciones'
import { ErrorApi } from '../lib/backend'
import { cargarTodo, CATALOGOS_VACIOS, estadoInicial, reducer } from '../lib/estado'
import { seedSolicitudes } from '../lib/fixtures'
import { usuarioDemo } from '../lib/permisos'

const [s1, s2] = seedSolicitudes()

describe('Estado · reducer', () => {
  it('arranca vacío y cargando: sin fixtures en modo API', () => {
    expect(estadoInicial.solicitudes).toEqual([])
    expect(estadoInicial.carga).toBe('cargando')
    expect(estadoInicial.catalogos).toEqual(CATALOGOS_VACIOS)
  })

  it('carga, error y reintento', () => {
    let estado = reducer(estadoInicial, { type: 'ERROR_CARGA', error: 'caído' })
    expect(estado).toEqual(jasmine.objectContaining({ carga: 'error', error: 'caído', solicitudes: [] }))
    estado = reducer(estado, { type: 'CARGANDO' })
    expect(estado.carga).toBe('cargando')
    estado = reducer(estado, { type: 'CARGADO', solicitudes: [s1], postulaciones: [], catalogos: CATALOGOS_VACIOS, notifs: [] })
    expect(estado).toEqual(jasmine.objectContaining({ carga: 'listo', error: '', solicitudes: [s1] }))
  })

  it('reemplaza o agrega solicitudes, y quita', () => {
    let estado = { ...estadoInicial, solicitudes: [s1] }
    estado = reducer(estado, { type: 'SOLICITUD', solicitud: { ...s1, version: 9 } })
    expect(estado.solicitudes).toEqual([{ ...s1, version: 9 }])
    estado = reducer(estado, { type: 'SOLICITUD', solicitud: s2 })
    expect(estado.solicitudes.map((s) => s.id)).toEqual([s2.id, s1.id])
    estado = reducer(estado, { type: 'QUITAR_SOLICITUD', id: s2.id })
    expect(estado.solicitudes.length).toBe(1)
  })

  it('postulaciones decididas y notificaciones leídas', () => {
    const notifs = [{ id: 'a', leida: false }, { id: 'b', leida: false }]
    let estado = { ...estadoInicial, postulaciones: [{ id: 'p1' }, { id: 'p2' }], notifs }
    estado = reducer(estado, { type: 'POSTULACION_DECIDIDA', id: 'p1' })
    expect(estado.postulaciones).toEqual([{ id: 'p2' }])
    estado = reducer(estado, { type: 'NOTIF_LEIDA', id: 'a' })
    expect(estado.notifs.map((n) => n.leida)).toEqual([true, false])
    estado = reducer(estado, { type: 'NOTIFS_LEIDAS' })
    expect(estado.notifs.every((n) => n.leida)).toBeTrue()
    estado = reducer(estado, { type: 'NOTIFS', notifs: [] })
    expect(estado.notifs).toEqual([])
    expect(reducer(estado, { type: 'DESCONOCIDA' })).toBe(estado)
  })
})

function apiFalsa(sobrescribir = {}) {
  return {
    todasLasSolicitudes: jasmine.createSpy('todas').and.resolveTo([s1]),
    fetchPostulaciones: jasmine.createSpy('postulaciones').and.resolveTo([{ id: 'p1' }]),
    fetchCatalogos: jasmine.createSpy('catalogos').and.resolveTo(CATALOGOS_VACIOS),
    listarNotificaciones: jasmine.createSpy('notifs').and.resolveTo([]),
    ...sobrescribir,
  }
}

describe('Estado · carga inicial según el rol', () => {
  it('el analista carga el triaje; el evaluador no lo pide', async () => {
    const api = apiFalsa()
    expect((await cargarTodo(api, usuarioDemo('analista'))).postulaciones).toEqual([{ id: 'p1' }])
    const otra = apiFalsa()
    expect((await cargarTodo(otra, usuarioDemo('evaluador'))).postulaciones).toEqual([])
    expect(otra.fetchPostulaciones).not.toHaveBeenCalled()
  })

  it('si una lectura falla, la carga completa falla (sin datos a medias)', async () => {
    const api = apiFalsa({ fetchCatalogos: jasmine.createSpy().and.rejectWith(new Error('caído')) })
    await expectAsync(cargarTodo(api, usuarioDemo('admin'))).toBeRejectedWithError('caído')
  })
})

describe('Acciones · sin éxito ficticio', () => {
  let dispatch
  let expirada
  beforeEach(() => {
    dispatch = jasmine.createSpy('dispatch')
    expirada = jasmine.createSpy('expirada')
  })

  it('un fallo de persistencia no toca el estado y propaga el motivo', async () => {
    const api = { actualizarSolicitud: jasmine.createSpy().and.rejectWith(new ErrorApi('CONFLICTO', 'Otra persona modificó', 409)) }
    const acciones = crearAcciones(api, dispatch, expirada)
    const error = await acciones.actualizarSolicitud(s1, { cargo: 'X' }).catch((e) => e)
    expect(error).toBeInstanceOf(ErrorOperacion)
    expect(error.code).toBe('CONFLICTO')
    expect(dispatch).not.toHaveBeenCalled()
    expect(expirada).not.toHaveBeenCalled()
  })

  it('una sesión expirada (401) devuelve al ingreso', async () => {
    const api = { transicionar: jasmine.createSpy().and.rejectWith(new ErrorApi('TOKEN_INVALIDO', 'Token', 401)) }
    await expectAsync(crearAcciones(api, dispatch, expirada).transicionar(s1, 'Entrevista Agendada')).toBeRejected()
    expect(expirada).toHaveBeenCalledTimes(1)
  })

  it('con éxito aplica la respuesta del servidor, no la versión local', async () => {
    const delServidor = { ...s1, version: 7, cargo: 'NORMALIZADO' }
    const api = { actualizarSolicitud: jasmine.createSpy().and.resolveTo(delServidor) }
    const resultado = await crearAcciones(api, dispatch, expirada).actualizarSolicitud(s1, { cargo: 'normalizado' })
    expect(resultado).toBe(delServidor)
    expect(api.actualizarSolicitud).toHaveBeenCalledWith(s1.id, s1.version, { cargo: 'normalizado' })
    expect(dispatch).toHaveBeenCalledWith({ type: 'SOLICITUD', solicitud: delServidor })
  })

  it('triaje: aceptar quita la postulación y agrega la solicitud; rechazar exige motivo', async () => {
    const api = {
      aceptarPostulacion: jasmine.createSpy().and.resolveTo(s2),
      rechazarPostulacion: jasmine.createSpy().and.resolveTo(undefined),
    }
    const acciones = crearAcciones(api, dispatch, expirada)
    await acciones.aceptarPostulacion('p1')
    expect(dispatch.calls.allArgs()).toEqual([[{ type: 'POSTULACION_DECIDIDA', id: 'p1' }], [{ type: 'SOLICITUD', solicitud: s2 }]])
    await expectAsync(acciones.rechazarPostulacion('p2', '')).toBeRejectedWithError(/motivo/)
    expect(api.rechazarPostulacion).not.toHaveBeenCalled()
    await acciones.rechazarPostulacion('p2', 'Duplicada')
    expect(dispatch).toHaveBeenCalledWith({ type: 'POSTULACION_DECIDIDA', id: 'p2' })
  })

  it('crear, eliminar, evaluar, aprobar y notificaciones despachan solo tras confirmar', async () => {
    const api = {
      crearSolicitud: jasmine.createSpy().and.resolveTo(s1),
      eliminarSolicitud: jasmine.createSpy().and.resolveTo(undefined),
      guardarEvaluacion: jasmine.createSpy().and.resolveTo({ notas: 'ok' }),
      aprobarEvaluacion: jasmine.createSpy().and.resolveTo({ ...s1, estado: 'Informe enviado' }),
      leerNotificacion: jasmine.createSpy().and.resolveTo(undefined),
      leerTodasNotificaciones: jasmine.createSpy().and.resolveTo(undefined),
      listarNotificaciones: jasmine.createSpy().and.resolveTo([{ id: 'n' }]),
    }
    const acciones = crearAcciones(api, dispatch, expirada)
    await acciones.crearSolicitud({})
    await acciones.eliminarSolicitud(s1.id, 'motivo')
    expect(await acciones.guardarEvaluacion(s1.id, {})).toEqual({ notas: 'ok' })
    await acciones.aprobarEvaluacion(s1.id, 'Recomendado', 'ALTO')
    await acciones.leerNotificacion('n')
    await acciones.leerTodas()
    await acciones.refrescarNotificaciones()
    expect(await acciones.leer(async () => 5)).toBe(5)
    expect(dispatch.calls.allArgs().map(([a]) => a.type)).toEqual([
      'SOLICITUD', 'QUITAR_SOLICITUD', 'SOLICITUD', 'NOTIF_LEIDA', 'NOTIFS_LEIDAS', 'NOTIFS',
    ])
  })

  it('normaliza errores del modo demo y valores no Error', async () => {
    const acciones = crearAcciones({}, dispatch, expirada)
    const conCodigo = await acciones.leer(() => Promise.reject(Object.assign(new Error('demo'), { code: 'SIN_PERMISOS' }))).catch((e) => e)
    expect(conCodigo.code).toBe('SIN_PERMISOS')
    const texto = await acciones.leer(() => Promise.reject('raro')).catch((e) => e)
    expect(texto.message).toBe('Ocurrió un error inesperado.')
    expect(textoError(new Error('x'))).toBe('x')
  })
})

describe('Postulación pública · mensajes de error', () => {
  it('traduce campos, rate limit y fallos de red', () => {
    expect(erroresDeEnvio(new ErrorApi('VALIDACION', 'x', 422, { correo: 'Debe ser válido.', otro: 'y' })))
      .toEqual(['Correo: Debe ser válido.', 'otro: y'])
    expect(erroresDeEnvio(new ErrorApi('LIMITE_EXCEDIDO', 'x', 429))[0]).toContain('más tarde')
    expect(erroresDeEnvio(new ErrorApi('ALMACENAMIENTO', 'No se pudo guardar el CV.', 502))).toEqual(['No se pudo guardar el CV.'])
    expect(erroresDeEnvio(new Error('red'))[0]).toContain('conexión')
  })
})
