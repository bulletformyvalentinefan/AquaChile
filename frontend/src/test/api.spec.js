import { createApi } from '../lib/api-client'
import { seedPostulaciones, seedSolicitudes } from '../lib/fixtures'
import { METRICAS_755 } from '../lib/constants'

// Simula exclusivamente el contrato que usa api-client, no una BD real.
function mockClient(data = [], error = null) {
  const query = {
    select: jasmine.createSpy('select').and.callFake(() => query),
    order: jasmine.createSpy('order').and.callFake(() => query),
    limit: jasmine.createSpy('limit').and.resolveTo({ data, error }),
    insert: jasmine.createSpy('insert').and.resolveTo({ error }),
  }
  const client = { from: jasmine.createSpy('from').and.returnValue(query) }
  return { query, client, api: createApi(client) }
}

describe('API · contrato Supabase y modo fixtures (sin red)', () => {
  const payload = {
    nombreCompleto: 'Persona Ficticia', correoHash: 'hash-demo',
    cargoInteres: 'OPERARIO', familiaCargo: 'OPERATIVO', ipHash: 'ip-demo',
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
      const row = {
        id: '11111111-1111-4111-8111-111111111111', candidato: { nombre_completo: 'Persona Ficticia' },
        reclutador_asignado: 'Reclutador', analista_solicitante: 'Analista', origen: 'INTERNO',
        familia_cargo: 'OPERATIVO', nombre_cargo: 'Operario', ubicacion: 'Planta',
        requiere_referencias: true, referido: true, ceco: '40120', documento_ref: 'demo.pdf',
        aspectos: 'Aspectos', fecha_solicitud: '2026-10-01', fecha_entrevista: '2026-10-02',
        fecha_envio: '2026-10-03', categoria: 'Recomendado', ajuste: 'ALTO', estado,
      }
      const { api, client, query } = mockClient([row])
      const [solicitud] = await api.fetchSolicitudes()
      expect(client.from).toHaveBeenCalledOnceWith('solicitudes_evaluacion')
      expect(query.select).toHaveBeenCalledOnceWith('*, candidato:candidatos(nombre_completo)')
      expect(query.limit).toHaveBeenCalledOnceWith(200)
      expect(solicitud).toEqual(jasmine.objectContaining({
        nombre: 'Persona Ficticia', estado: etiqueta, origen: 'INTERNO',
        requiereRef: 'SÍ', referido: 'SÍ', categoria: 'Recomendado', ajuste: 'ALTO', cv: 'demo.pdf',
        familia: 'OPERATIVO', cargo: 'Operario', analista: 'Analista', reclutador: 'Reclutador',
      }))
      expect(solicitud.id).toBe('11111111-1111-4111-8111-111111111111')
      expect((await api.fetchSolicitudes())[0].id).toBe(solicitud.id)
      expect(row.estado).toBe(estado)
    })
  }

  it('tolera relaciones y campos opcionales nulos', async () => {
    const { api } = mockClient([{ id: '22222222-2222-4222-8222-222222222222', candidato: null }])
    expect((await api.fetchSolicitudes())[0]).toEqual(jasmine.objectContaining({
      nombre: 'Candidato 22222222-2222-4222-8222-222222222222', estado: 'Evaluación Recibida', origen: 'EXTERNO',
      requiereRef: 'NO', referido: 'NO', cv: 'CV.pdf', categoria: '', ajuste: '',
    }))
  })

  it('mapea postulaciones sin exponer hashes ni referencias privadas', async () => {
    const row = {
      id: 'uuid-demo', nombre_completo: 'Persona Ficticia', cargo_interes: 'Operario',
      familia_cargo: 'OPERATIVO', estado: 'RECHAZADA', motivo_rechazo: 'Motivo',
      created_at: '2026-10-01', expires_at: '2026-10-16', correo_hash: 'privado', ip_hash: 'privado',
    }
    const { api, client, query } = mockClient([row])
    expect(await api.fetchPostulaciones()).toEqual([{
      id: 'uuid-demo', nombreCompleto: 'Persona Ficticia', cargoInteres: 'Operario',
      familiaCargo: 'OPERATIVO', estado: 'RECHAZADA', motivoRechazo: 'Motivo',
      createdAt: '2026-10-01', expiresAt: '2026-10-16', correoHash: '', ipHash: '',
      cvRef: null, decidedBy: '', decidedAt: '',
    }])
    expect(client.from).toHaveBeenCalledOnceWith('postulaciones_publicas')
    expect(query.select).toHaveBeenCalledOnceWith('id,nombre_completo,cargo_interes,familia_cargo,estado,created_at,expires_at,motivo_rechazo')
    expect(query.order).toHaveBeenCalledOnceWith('created_at', { ascending: false })
    expect(query.limit).toHaveBeenCalledOnceWith(100)
  })

  it('mapea postulaciones con campos ausentes', async () => {
    const { api } = mockClient([{ id: '55555555-5555-4555-8555-555555555555' }])
    expect((await api.fetchPostulaciones())[0]).toEqual(jasmine.objectContaining({
      id: '55555555-5555-4555-8555-555555555555', nombreCompleto: '', cargoInteres: '', familiaCargo: '', estado: 'PENDIENTE',
      motivoRechazo: '', createdAt: '', expiresAt: '',
    }))
  })

  for (const method of ['fetchSolicitudes', 'fetchPostulaciones']) {
    it(`${method}: una respuesta vacía no se reemplaza por fixtures`, async () => {
      expect(await mockClient([]).api[method]()).toEqual([])
    })
    it(`${method}: documenta el fallback demo ante un error de Supabase`, async () => {
      const { api } = mockClient(null, { message: 'permission denied', code: '42501' })
      const expected = method === 'fetchSolicitudes' ? seedSolicitudes() : seedPostulaciones()
      expect(await api[method]()).toEqual(expected)
    })
    it(`${method}: una respuesta nula usa fixtures`, async () => {
      const { api } = mockClient(null)
      expect((await api[method]()).length).toBeGreaterThan(0)
    })
    it(`${method}: no oculta excepciones de transporte`, async () => {
      const { api, query } = mockClient()
      query.limit.and.rejectWith(new Error('offline'))
      await expectAsync(api[method]()).toBeRejectedWithError('offline')
    })
  }

  it('inserta solo los campos del contrato, sin enviar el nombre camelCase', async () => {
    const { api, query, client } = mockClient()
    expect(await api.enviarPostulacion(payload)).toEqual({ ok: true })
    expect(client.from).toHaveBeenCalledOnceWith('postulaciones_publicas')
    expect(query.insert).toHaveBeenCalledOnceWith({
      nombre_completo: payload.nombreCompleto, correo_hash: payload.correoHash,
      cargo_interes: payload.cargoInteres, familia_cargo: payload.familiaCargo, ip_hash: payload.ipHash,
    })
  })

  it('rechaza el envío si Supabase devuelve un error', async () => {
    expect(await mockClient(null, { message: 'denied' }).api.enviarPostulacion(payload)).toEqual({ ok: false })
  })

  it('propaga un error de transporte al enviar', async () => {
    const { api, query } = mockClient()
    query.insert.and.rejectWith(new Error('offline'))
    await expectAsync(api.enviarPostulacion(payload)).toBeRejectedWithError('offline')
  })
})
