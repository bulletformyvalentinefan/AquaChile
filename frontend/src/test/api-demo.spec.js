// Modo demo explícito: mismo contrato y mismas reglas que la API, en memoria.
import { createDemoApi, DEMO_EVALUADORES, ErrorDemo } from '../lib/api-demo'
import { COMPETENCIAS_5 } from '../lib/constants'
import { usuarioDemo } from '../lib/permisos'

const filtro = { q: '', familia: '', estado: '', reclutador: '', categoria: '', page: 1, perPage: 10 }
const pdf = (nombre) => new File(['%PDF-1.4'], nombre, { type: 'application/pdf' })

function nuevaSolicitud(extra = {}) {
  return {
    reclutador: 'Camila Muñoz', nombre: 'persona demo', origen: 'EXTERNO', familia: 'OPERATIVO', cargo: 'operario',
    ubicacion: 'PLANTA CALBUCO', requiereRef: 'NO', ceco: '40210', aspectos: 'liderazgo', referido: 'NO',
    cv: pdf('cv.pdf'), descriptor: pdf('descriptor.pdf'), ...extra,
  }
}

function informeCompleto(base) {
  return {
    ...base, sintesis: 'Síntesis', fortalezas: 'F', brechas: 'B', ajuste: 'ALTO',
    competencias: COMPETENCIAS_5.map((competencia) => ({ competencia, puntaje: 4 })),
  }
}

describe('API demo · reglas y flujo en memoria', () => {
  let usuario
  let api
  const como = (rol) => {
    usuario = usuarioDemo(rol)
  }
  beforeEach(() => {
    usuario = null
    api = createDemoApi(() => usuario)
  })

  it('sin sesión no hay operaciones internas', async () => {
    await expectAsync(api.me()).toBeRejectedWith(jasmine.objectContaining({ code: 'NO_AUTENTICADO' }))
    await expectAsync(api.crearSolicitud(nuevaSolicitud())).toBeRejectedWith(jasmine.any(ErrorDemo))
  })

  it('pagina y filtra en el "servidor" demo', async () => {
    como('admin')
    expect((await api.me()).rol).toBe('admin')
    const pagina = await api.listarSolicitudes({ ...filtro, page: 99 })
    expect(pagina.page).toBe(pagina.pages)
    expect(pagina.total).toBe((await api.todasLasSolicitudes()).length)
    const felipe = await api.listarSolicitudes({ ...filtro, q: 'FELIPE' })
    expect(felipe.items.map((s) => s.nombre)).toEqual(['FELIPE ANDRADE'])
  })

  it('flujo completo: postular → aceptar → asignar y agendar → realizar → evaluar → aprobar', async () => {
    const { id } = await api.enviarPostulacion({ nombreCompleto: 'Rosa Demo', correo: 'r@demo.cl', cargoInteres: 'Operaria', familiaCargo: 'OPERATIVO', consentimiento: true, cv: pdf('cv.pdf'), idempotencyKey: 'k' })

    como('analista')
    expect((await api.fetchPostulaciones()).some((p) => p.id === id)).toBeTrue()
    let solicitud = await api.aceptarPostulacion(id)
    expect(solicitud.nombre).toBe('ROSA DEMO')
    await expectAsync(api.aceptarPostulacion(id)).toBeRejectedWith(jasmine.objectContaining({ code: 'ESTADO_INVALIDO' }))
    expect((await api.fetchPostulaciones()).some((p) => p.id === id)).toBeFalse()

    solicitud = await api.actualizarSolicitud(solicitud.id, solicitud.version, { evaluadorId: DEMO_EVALUADORES[0].id, fechaEntrevista: '2026-10-20T15:00:00.000Z' })
    expect(solicitud.estado).toBe('Entrevista Agendada')
    expect(solicitud.evaluador).toBe(DEMO_EVALUADORES[0].nombre)
    await expectAsync(api.transicionar(solicitud.id, 'Entrevista Realizada', solicitud.version))
      .toBeRejectedWith(jasmine.objectContaining({ code: 'TRANSICION_INVALIDA' }))

    como('evaluador')
    await expectAsync(api.transicionar(solicitud.id, 'Entrevista Realizada', solicitud.version - 1))
      .toBeRejectedWith(jasmine.objectContaining({ code: 'CONFLICTO' }))
    solicitud = await api.transicionar(solicitud.id, 'Entrevista Realizada', solicitud.version)

    expect(await api.obtenerEvaluacion(solicitud.id)).toBeNull()
    await expectAsync(api.aprobarEvaluacion(solicitud.id, 'Recomendado', 'ALTO')).toBeRejectedWith(jasmine.objectContaining({ code: 'VALIDACION' }))
    let borrador = await api.guardarEvaluacion(solicitud.id, { notas: 'n', competencias: [], evidencia: '', sintesis: '', fortalezas: '', brechas: '', ajuste: '', categoria: '', estado: 'borrador', updatedAt: '' })
    await expectAsync(api.aprobarEvaluacion(solicitud.id, 'Recomendado', '')).toBeRejectedWith(jasmine.objectContaining({ code: 'VALIDACION' }))
    await expectAsync(api.guardarEvaluacion(solicitud.id, { ...borrador, updatedAt: 'viejo' })).toBeRejectedWith(jasmine.objectContaining({ code: 'CONFLICTO' }))
    borrador = await api.guardarEvaluacion(solicitud.id, informeCompleto(borrador))
    expect((await api.obtenerEvaluacion(solicitud.id)).sintesis).toBe('Síntesis')
    await expectAsync(api.aprobarEvaluacion(solicitud.id, 'Excelente', '')).toBeRejectedWith(jasmine.objectContaining({ code: 'VALIDACION' }))

    const aprobada = await api.aprobarEvaluacion(solicitud.id, 'Recomendado', '')
    expect(aprobada).toEqual(jasmine.objectContaining({ estado: 'Informe enviado', categoria: 'Recomendado', ajuste: 'ALTO' }))
    expect(aprobada.fechaEnvio).toMatch(/^\d{4}-\d{2}-\d{2}$/)
    await expectAsync(api.guardarEvaluacion(solicitud.id, borrador)).toBeRejectedWith(jasmine.objectContaining({ code: 'ESTADO_INVALIDO' }))

    como('admin')
    const acciones = (await api.listarEventos()).map((e) => e.accion)
    expect(acciones).toEqual(jasmine.arrayContaining(['aceptar', 'editar', 'transicion', 'guardar_borrador', 'aprobar']))
    const metricas = await api.fetchMetricas()
    expect(metricas.total).toBe((await api.todasLasSolicitudes()).length)
  })

  it('aprobar exige la entrevista realizada', async () => {
    como('admin')
    const [recibida] = (await api.listarSolicitudes({ ...filtro, estado: 'Evaluación Recibida' })).items
    await expectAsync(api.aprobarEvaluacion(recibida.id, 'Recomendado', 'ALTO')).toBeRejectedWith(jasmine.objectContaining({ code: 'ESTADO_INVALIDO' }))
  })

  it('crear solicitud: permisos, regla de referido y documentos descargables', async () => {
    como('evaluador')
    await expectAsync(api.crearSolicitud(nuevaSolicitud())).toBeRejectedWith(jasmine.objectContaining({ code: 'SIN_PERMISOS' }))

    como('analista')
    await expectAsync(api.crearSolicitud(nuevaSolicitud({ origen: 'INTERNO', referido: 'SÍ' }))).toBeRejectedWith(jasmine.objectContaining({ code: 'VALIDACION' }))
    await expectAsync(api.crearSolicitud(nuevaSolicitud({ descriptor: null }))).toBeRejectedWith(jasmine.objectContaining({ code: 'VALIDACION' }))
    const creada = await api.crearSolicitud(nuevaSolicitud())
    expect(creada).toEqual(jasmine.objectContaining({ nombre: 'PERSONA DEMO', cargo: 'OPERARIO', analista: usuario.nombre, estado: 'Evaluación Recibida', version: 1 }))

    const documentos = await api.listarDocumentos(creada.id)
    expect(documentos.map((d) => d.tipo)).toEqual(['cv', 'descriptor'])
    expect(creada.cv).toBe(documentos[0].id)
    expect(await (await api.descargarDocumento(documentos[0].id)).text()).toBe('%PDF-1.4')
    await expectAsync(api.descargarDocumento('no-existe')).toBeRejectedWith(jasmine.objectContaining({ code: 'NO_ENCONTRADO' }))
  })

  it('editar con versión vieja es conflicto; borrar exige motivo', async () => {
    como('analista')
    const [primera] = await api.todasLasSolicitudes()
    const editada = await api.actualizarSolicitud(primera.id, primera.version, { cargo: 'nuevo', reclutador: 'R', familia: 'F', ubicacion: 'U', ceco: '9', aspectos: 'a' })
    expect(editada).toEqual(jasmine.objectContaining({ cargo: 'NUEVO', aspectos: 'A', version: primera.version + 1 }))
    await expectAsync(api.actualizarSolicitud(primera.id, primera.version, { cargo: 'x' })).toBeRejectedWith(jasmine.objectContaining({ code: 'CONFLICTO' }))
    await expectAsync(api.actualizarSolicitud(primera.id, editada.version, { evaluadorId: 'otro' })).toBeRejectedWith(jasmine.objectContaining({ code: 'VALIDACION' }))
    await expectAsync(api.eliminarSolicitud(primera.id, '')).toBeRejectedWith(jasmine.objectContaining({ code: 'VALIDACION' }))
    await api.eliminarSolicitud(primera.id, 'duplicada')
    await expectAsync(api.obtenerEvaluacion(primera.id)).toBeRejectedWith(jasmine.objectContaining({ code: 'NO_ENCONTRADO' }))
  })

  it('triaje demo: motivo de lista cerrada y solo pendientes', async () => {
    como('analista')
    const [pendiente] = await api.fetchPostulaciones()
    await expectAsync(api.rechazarPostulacion(pendiente.id, 'otro')).toBeRejectedWith(jasmine.objectContaining({ code: 'VALIDACION' }))
    await api.rechazarPostulacion(pendiente.id, 'Duplicada')
    await expectAsync(api.rechazarPostulacion(pendiente.id, 'Duplicada')).toBeRejectedWith(jasmine.objectContaining({ code: 'ESTADO_INVALIDO' }))
    await expectAsync(api.aceptarPostulacion('no-existe')).toBeRejectedWith(jasmine.objectContaining({ code: 'NO_ENCONTRADO' }))
  })

  it('auditoría solo para jefatura/admin; catálogos, CSV y notificaciones', async () => {
    como('analista')
    await expectAsync(api.listarEventos()).toBeRejectedWith(jasmine.objectContaining({ code: 'SIN_PERMISOS' }))
    const catalogos = await api.fetchCatalogos()
    expect(catalogos.familias.length).toBe(14)
    expect(catalogos.motivos.length).toBe(4)
    expect(catalogos.evaluadores.length).toBe(DEMO_EVALUADORES.length)
    const csv = await (await api.exportarCSV({ ...filtro, q: 'FELIPE' })).text()
    expect(csv.split('\r\n').length).toBe(2)
    expect(await api.listarNotificaciones()).toEqual([])
    await api.leerNotificacion('x')
    await api.leerTodasNotificaciones()
    como('jefatura')
    expect(Array.isArray(await api.listarEventos())).toBeTrue()
  })
})
